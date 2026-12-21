import { Injectable } from '@nestjs/common';
import {
  READINESS_THRESHOLDS,
  REQUIREMENT_PRIORITIES,
  type GateStatus,
  type ReadinessVerdict,
  type RequirementPriority,
} from '@quality-intelligence/shared/tokens';
import type {
  QualityInsights,
  ReadinessGate,
  RegressionCandidate,
  ReleaseReadiness,
  TraceabilityRow,
} from '@quality-intelligence/shared/types';
import { PrismaService } from '../prisma/prisma.service';
import { InsightsService } from './insights.service';
import { TraceabilityService } from './traceability.service';
import { percent } from './quality.util';

const PRIORITY_RISK: Record<RequirementPriority, number> = {
  critical: 40,
  high: 30,
  medium: 15,
  low: 5,
};
const ASSESSED_RISK: Record<RequirementPriority, number> = {
  critical: 10,
  high: 5,
  medium: 0,
  low: 0,
};
const MAX_RISK = 100;
const TESTED_STAGES = new Set(['approved', 'automated', 'passing', 'failing']);
const isImportant = (row: TraceabilityRow) =>
  row.priority === 'critical' || row.priority === 'high';

/**
 * Release readiness: deterministic gates over traceability, runs, defects and reviews, plus a
 * risk-ranked regression list. Nothing here calls a model, so the verdict is reproducible and
 * can be used as a CI gate; the AI briefing on the Insights page explains it in words.
 */
@Injectable()
export class ReleaseReadinessService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly traceability: TraceabilityService,
    private readonly insights: InsightsService,
  ) {}

  async assess(projectId: string): Promise<ReleaseReadiness> {
    const [matrix, insights, assessments] = await Promise.all([
      this.traceability.matrix(projectId),
      this.insights.get(projectId),
      this.latestAssessmentRisk(projectId),
    ]);
    const gates = this.gates(matrix.rows, insights);
    return {
      verdict: verdictOf(gates),
      qualityScore: insights.qualityScore,
      gates,
      regression: this.regression(matrix.rows, assessments),
      generatedAt: new Date(),
    };
  }

  private gates(rows: TraceabilityRow[], insights: QualityInsights): ReadinessGate[] {
    const gates: ReadinessGate[] = [];
    const untested = rows.filter((row) => isImportant(row) && !TESTED_STAGES.has(row.stage));
    const untestedCritical = untested.filter((row) => row.priority === 'critical');
    gates.push({
      key: 'critical_coverage',
      label: 'Critical and high requirements have approved tests',
      status: untestedCritical.length > 0 ? 'fail' : untested.length > 0 ? 'warn' : 'pass',
      detail:
        untested.length === 0
          ? 'Every critical and high priority requirement has approved tests.'
          : `${untestedCritical.length} critical and ${untested.length - untestedCritical.length} high priority requirements have no approved tests.`,
    });

    const failing = rows.filter((row) => row.failingScripts > 0);
    const failingImportant = failing.filter(isImportant);
    gates.push({
      key: 'automation_passing',
      label: 'Automated tests pass',
      status: failingImportant.length > 0 ? 'fail' : failing.length > 0 ? 'warn' : 'pass',
      detail:
        failing.length === 0
          ? 'No requirement has a failing automated test.'
          : `${failing.length} requirements have failing automated tests, ${failingImportant.length} of them critical or high priority.`,
    });

    const openBySeverity = Object.fromEntries(
      insights.openDefectsBySeverity.map((item) => [item.severity, item.count]),
    );
    const critical = openBySeverity.critical ?? 0;
    const high = openBySeverity.high ?? 0;
    gates.push({
      key: 'open_defects',
      label: 'No open critical or high defects',
      status: critical > 0 ? 'fail' : high > 0 ? 'warn' : 'pass',
      detail:
        critical + high === 0
          ? 'No open critical or high severity defects.'
          : `${critical} critical and ${high} high severity defects are open.`,
    });

    const passRate = insights.scoreParts.passRate;
    gates.push({
      key: 'pass_rate',
      label: `Pass rate of at least ${READINESS_THRESHOLDS.passRatePass}% in the last 30 days`,
      status: thresholdStatus(
        passRate,
        READINESS_THRESHOLDS.passRatePass,
        READINESS_THRESHOLDS.passRateWarn,
      ),
      detail:
        passRate === null ? 'No finished runs in the last 30 days.' : `Pass rate is ${passRate}%.`,
    });

    const coverage = percent(
      rows.filter((row) => TESTED_STAGES.has(row.stage)).length,
      rows.length,
    );
    gates.push({
      key: 'requirement_coverage',
      label: `At least ${READINESS_THRESHOLDS.coveragePass}% of requirements have approved tests`,
      status: thresholdStatus(
        coverage,
        READINESS_THRESHOLDS.coveragePass,
        READINESS_THRESHOLDS.coverageWarn,
      ),
      detail:
        coverage === null
          ? 'There are no requirements yet.'
          : `${coverage}% of requirements have approved tests.`,
    });

    gates.push({
      key: 'flaky_tests',
      label: 'No flaky automated tests',
      status: insights.flakyScripts.length > 0 ? 'warn' : 'pass',
      detail:
        insights.flakyScripts.length === 0
          ? 'No script switches between passing and failing.'
          : `${insights.flakyScripts.length} scripts switch between passing and failing.`,
    });

    const pending = insights.pendingReviews;
    const waiting = pending.healingProposals + pending.draftDefects;
    gates.push({
      key: 'pending_reviews',
      label: 'No script fixes or defects waiting for review',
      status: waiting > 0 ? 'warn' : 'pass',
      detail:
        waiting === 0
          ? 'Nothing is waiting for review.'
          : `${pending.healingProposals} script fixes and ${pending.draftDefects} draft defects wait for review.`,
    });
    return gates;
  }

  private regression(
    rows: TraceabilityRow[],
    assessed: Map<string, RequirementPriority>,
  ): RegressionCandidate[] {
    return rows
      .map((row) => {
        const reasons: string[] = [`${row.priority} priority`];
        let score = PRIORITY_RISK[row.priority];
        if (row.failingScripts > 0) {
          score += 25;
          reasons.push('automated test failing');
        } else if (row.lastRunStatus === 'error') {
          score += 10;
          reasons.push('last run errored');
        }
        if (row.openDefects > 0) {
          score += Math.min(row.openDefects * 10, 20);
          reasons.push(`${row.openDefects} open defect${row.openDefects === 1 ? '' : 's'}`);
        }
        if (row.coverageScore !== null && row.coverageScore < 50) {
          score += 10;
          reasons.push(`acceptance criteria coverage ${row.coverageScore}%`);
        }
        if (row.scripts === 0) {
          score += 10;
          reasons.push('not automated');
        }
        const risk = assessed.get(row.requirementId);
        if (risk && ASSESSED_RISK[risk] > 0) {
          score += ASSESSED_RISK[risk];
          reasons.push(`assessed as ${risk} risk`);
        }
        return {
          requirementId: row.requirementId,
          title: row.title,
          priority: row.priority,
          externalId: row.externalId,
          riskScore: Math.min(score, MAX_RISK),
          reasons,
          automated: row.scripts > 0,
        };
      })
      .sort((a, b) => b.riskScore - a.riskScore || a.title.localeCompare(b.title))
      .slice(0, READINESS_THRESHOLDS.regressionListSize);
  }

  /** Latest AI risk level per requirement, from work item assessments. */
  private async latestAssessmentRisk(projectId: string): Promise<Map<string, RequirementPriority>> {
    const rows = await this.prisma.workItemAssessment.findMany({
      where: { projectId },
      orderBy: { createdAt: 'desc' },
      select: { requirementId: true, riskLevel: true },
    });
    const latest = new Map<string, RequirementPriority>();
    for (const row of rows) {
      const level = REQUIREMENT_PRIORITIES.find((priority) => priority === row.riskLevel);
      if (level && !latest.has(row.requirementId)) latest.set(row.requirementId, level);
    }
    return latest;
  }
}

function thresholdStatus(value: number | null, pass: number, warn: number): GateStatus {
  if (value === null) return 'warn';
  if (value >= pass) return 'pass';
  return value >= warn ? 'warn' : 'fail';
}

export function verdictOf(gates: ReadinessGate[]): ReadinessVerdict {
  if (gates.some((gate) => gate.status === 'fail')) return 'blocked';
  return gates.some((gate) => gate.status === 'warn') ? 'at_risk' : 'ready';
}

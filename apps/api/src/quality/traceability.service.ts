import { Injectable } from '@nestjs/common';
import type { RunStatus, TraceStage } from '@quality-intelligence/shared/tokens';
import type { TraceabilityMatrix, TraceabilityRow } from '@quality-intelligence/shared/types';
import { PrismaService } from '../prisma/prisma.service';
import { splitCriteria } from './quality.util';

const APPROVED = 'approved';
const FINISHED: RunStatus[] = ['passed', 'failed', 'error'];
const FAILING: RunStatus[] = ['failed', 'error'];
const PRIORITY_ORDER = { critical: 0, high: 1, medium: 2, low: 3 } as const;

interface ScriptOutcome {
  status: RunStatus | null;
  at: Date | null;
}

/**
 * Requirement → scenario → test case → script → latest run, computed from the database.
 * Deterministic on purpose: the matrix is evidence, so no model is involved.
 */
@Injectable()
export class TraceabilityService {
  constructor(private readonly prisma: PrismaService) {}

  async matrix(projectId: string): Promise<TraceabilityMatrix> {
    const [requirements, scenarios, testCases, latestRuns, defects, reports] = await Promise.all([
      this.prisma.requirement.findMany({
        where: { projectId },
        select: {
          id: true,
          title: true,
          priority: true,
          externalId: true,
          acceptanceCriteria: true,
        },
      }),
      this.prisma.testScenario.groupBy({
        by: ['requirementId', 'status'],
        where: { projectId },
        _count: { _all: true },
      }),
      this.prisma.testCase.findMany({
        where: { projectId },
        select: {
          status: true,
          scenario: { select: { requirementId: true } },
          script: { select: { id: true, currentVersionId: true } },
        },
      }),
      this.prisma.testRun.findMany({
        where: { projectId, status: { in: FINISHED } },
        distinct: ['scriptId'],
        orderBy: { createdAt: 'desc' },
        select: { scriptId: true, status: true, createdAt: true },
      }),
      this.prisma.defect.groupBy({
        by: ['requirementId'],
        where: { projectId, status: 'open', requirementId: { not: null } },
        _count: { _all: true },
      }),
      this.prisma.coverageReport.findMany({
        where: { projectId },
        distinct: ['requirementId'],
        orderBy: { createdAt: 'desc' },
        select: { requirementId: true, score: true, createdAt: true },
      }),
    ]);

    const outcomes = new Map<string, ScriptOutcome>(
      latestRuns.map((run) => [run.scriptId, { status: run.status, at: run.createdAt }]),
    );
    const openDefects = new Map(defects.map((row) => [row.requirementId, row._count._all]));
    const coverage = new Map(reports.map((report) => [report.requirementId, report]));

    const rows = requirements.map((requirement): TraceabilityRow => {
      const scenarioCounts = scenarios.filter((row) => row.requirementId === requirement.id);
      const cases = testCases.filter((row) => row.scenario.requirementId === requirement.id);
      const scripts = cases.flatMap((row) => (row.script?.currentVersionId ? [row.script.id] : []));
      const scriptOutcomes = scripts.map(
        (scriptId) => outcomes.get(scriptId) ?? { status: null, at: null },
      );
      const ran = scriptOutcomes.filter((outcome) => outcome.status !== null);
      const failing = ran.filter((outcome) => FAILING.includes(outcome.status as RunStatus));
      const passing = ran.filter((outcome) => outcome.status === 'passed');
      const last = ran.reduce<ScriptOutcome | null>(
        (latest, outcome) =>
          !latest || (outcome.at && latest.at && outcome.at > latest.at) ? outcome : latest,
        null,
      );
      const approvedCases = cases.filter((row) => row.status === APPROVED).length;
      const scenarioTotal = scenarioCounts.reduce((sum, row) => sum + row._count._all, 0);
      const report = coverage.get(requirement.id);

      return {
        requirementId: requirement.id,
        title: requirement.title,
        priority: requirement.priority,
        externalId: requirement.externalId,
        criteriaCount: splitCriteria(requirement.acceptanceCriteria).length,
        scenarios: scenarioTotal,
        approvedScenarios: scenarioCounts
          .filter((row) => row.status === APPROVED)
          .reduce((sum, row) => sum + row._count._all, 0),
        testCases: cases.length,
        approvedTestCases: approvedCases,
        scripts: scripts.length,
        passingScripts: passing.length,
        failingScripts: failing.length,
        lastRunStatus: last?.status ?? null,
        lastRunAt: last?.at ?? null,
        openDefects: openDefects.get(requirement.id) ?? 0,
        coverageScore: report?.score ?? null,
        coverageAnalysedAt: report?.createdAt ?? null,
        stage: this.stage(scenarioTotal, approvedCases, scripts.length, ran.length, failing.length),
      };
    });

    rows.sort(
      (a, b) =>
        PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] || a.title.localeCompare(b.title),
    );

    return {
      rows,
      totals: {
        requirements: rows.length,
        withApprovedTests: rows.filter((row) => row.approvedTestCases > 0).length,
        automated: rows.filter((row) => row.scripts > 0).length,
        passing: rows.filter((row) => row.stage === 'passing').length,
        failing: rows.filter((row) => row.stage === 'failing').length,
        untested: rows.filter((row) => row.approvedTestCases === 0).length,
      },
    };
  }

  private stage(
    scenarios: number,
    approvedCases: number,
    scripts: number,
    ran: number,
    failing: number,
  ): TraceStage {
    if (scenarios === 0) return 'none';
    if (approvedCases === 0) return 'designed';
    if (scripts === 0) return 'approved';
    if (ran === 0) return 'automated';
    return failing > 0 ? 'failing' : 'passing';
  }
}

import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  AI_MESSAGES,
  DASHBOARD_WINDOW_DAYS,
  DEFECT_SEVERITIES,
  FAILURE_CATEGORIES,
  FLAKY_LOOKBACK_RUNS,
  FLAKY_MIN_FLIPS,
  INSIGHT_LIST_LIMIT,
  INSIGHT_STALE_DAYS,
  SKILL_SLUGS,
  type RunStatus,
} from '@quality-intelligence/shared/tokens';
import {
  qualityInsightsOutputSchema,
  type InsightItem,
  type QualityInsights,
} from '@quality-intelligence/shared/types';
import { LlmService } from '../ai/llm.service';
import { buildInputPrompt, SkillPromptService } from '../ai/skill-prompt.service';
import { DAY_MS } from '../common/constants';
import { InFlightLock } from '../common/utils/in-flight-lock';
import { PrismaService } from '../prisma/prisma.service';
import { countFlips, percent, weightedScore } from './quality.util';

const APPROVED = 'approved';
const FINISHED: RunStatus[] = ['passed', 'failed', 'error'];
const PRIORITY_RANK = { critical: 0, high: 1, medium: 2, low: 3 } as const;

/** How much each part counts toward the overall quality score. */
const SCORE_WEIGHTS = { coverage: 0.35, passRate: 0.3, stability: 0.2, reviewHealth: 0.15 };

type Metrics = Omit<QualityInsights, 'aiSummary'>;

/**
 * Project-level quality signals computed from the data (score, risks, backlog), plus an
 * optional AI briefing generated from those same numbers.
 */
@Injectable()
export class InsightsService {
  private readonly lock = new InFlightLock(AI_MESSAGES.busy);

  constructor(
    private readonly prisma: PrismaService,
    private readonly llm: LlmService,
    private readonly prompts: SkillPromptService,
  ) {}

  async get(projectId: string): Promise<QualityInsights> {
    const [metrics, latest] = await Promise.all([
      this.metrics(projectId),
      this.prisma.insightReport.findFirst({
        where: { projectId },
        orderBy: { createdAt: 'desc' },
      }),
    ]);
    const parsed = latest ? qualityInsightsOutputSchema.safeParse(latest.content) : null;
    return {
      ...metrics,
      aiSummary:
        latest && parsed?.success ? { content: parsed.data, createdAt: latest.createdAt } : null,
    };
  }

  summarize(projectId: string): Promise<QualityInsights> {
    return this.lock.run(`insights:${projectId}`, async () => {
      const metrics = await this.metrics(projectId);
      const stepInput = {
        qualityScore: metrics.qualityScore,
        scoreParts: metrics.scoreParts,
        untestedRequirements: metrics.untestedRequirements.map((item) => item.title),
        flakyScripts: metrics.flakyScripts.map((item) => `${item.title}: ${item.detail}`),
        failingScripts: metrics.failingScripts.map((item) => item.title),
        staleScripts: metrics.staleScripts.map((item) => item.title),
        pendingReviews: metrics.pendingReviews,
        failureCategories: metrics.failureCategories,
        openDefectsBySeverity: metrics.openDefectsBySeverity,
      };
      const prompt = await this.prompts.load(SKILL_SLUGS.qualityInsights, 'qualityInsights', {
        projectId,
        input: stepInput,
      });
      const output = await this.llm.generateJson({
        label: 'quality insights',
        system: prompt.system,
        prompt: buildInputPrompt(stepInput),
        schema: prompt.schema,
      });
      await this.prisma.insightReport.create({
        data: {
          projectId,
          content: output as unknown as Prisma.InputJsonValue,
          skillVersionId: prompt.skillVersionId,
        },
      });
      return this.get(projectId);
    });
  }

  async metrics(projectId: string): Promise<Metrics> {
    const since = new Date(Date.now() - DASHBOARD_WINDOW_DAYS * DAY_MS);
    const staleBefore = new Date(Date.now() - INSIGHT_STALE_DAYS * DAY_MS);
    const [
      requirements,
      testCaseCounts,
      recentRuns,
      scripts,
      pendingScenarios,
      pendingCases,
      pendingProposals,
      draftDefects,
      categories,
      severities,
    ] = await Promise.all([
      this.prisma.requirement.findMany({
        where: { projectId },
        select: {
          id: true,
          title: true,
          priority: true,
          scenarios: {
            select: { testCases: { where: { status: APPROVED }, select: { id: true } } },
          },
        },
      }),
      this.prisma.testCase.groupBy({
        by: ['status'],
        where: { projectId },
        _count: { _all: true },
      }),
      this.prisma.testRun.findMany({
        where: { projectId, status: { in: FINISHED }, createdAt: { gte: since } },
        select: { status: true },
      }),
      this.prisma.testScript.findMany({
        where: { projectId, currentVersionId: { not: null } },
        select: {
          id: true,
          testCase: { select: { title: true } },
          runs: {
            where: { status: { in: FINISHED } },
            orderBy: { createdAt: 'desc' },
            take: FLAKY_LOOKBACK_RUNS,
            select: { status: true, createdAt: true },
          },
        },
      }),
      this.prisma.testScenario.count({ where: { projectId, status: 'draft' } }),
      this.prisma.testCase.count({ where: { projectId, status: 'draft' } }),
      this.prisma.healingProposal.count({ where: { status: 'pending', script: { projectId } } }),
      this.prisma.defect.count({ where: { projectId, status: 'draft' } }),
      this.prisma.failureAnalysis.groupBy({
        by: ['category'],
        where: { projectId, createdAt: { gte: since } },
        _count: { _all: true },
      }),
      this.prisma.defect.groupBy({
        by: ['severity'],
        where: { projectId, status: 'open' },
        _count: { _all: true },
      }),
    ]);

    const untested = requirements
      .filter((requirement) =>
        requirement.scenarios.every((scenario) => scenario.testCases.length === 0),
      )
      .sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]);

    const flaky: InsightItem[] = [];
    const failing: InsightItem[] = [];
    const stale: InsightItem[] = [];
    let scriptsWithHistory = 0;
    for (const script of scripts) {
      const title = script.testCase.title;
      const chronological = [...script.runs].reverse().map((run) => run.status);
      const flips = countFlips(chronological);
      if (script.runs.length >= 3) scriptsWithHistory += 1;
      if (flips >= FLAKY_MIN_FLIPS) {
        flaky.push({
          id: script.id,
          title,
          detail: `Switched between pass and fail ${flips} times in the last ${script.runs.length} runs`,
        });
      }
      const last = script.runs[0];
      if (last && last.status !== 'passed') {
        failing.push({ id: script.id, title, detail: `Last run ${last.status}` });
      }
      if (!last || last.createdAt < staleBefore) {
        stale.push({
          id: script.id,
          title,
          detail: last ? `Not run for over ${INSIGHT_STALE_DAYS} days` : 'Never run',
        });
      }
    }

    const casesTotal = testCaseCounts.reduce((sum, row) => sum + row._count._all, 0);
    const casesApproved = testCaseCounts.find((row) => row.status === APPROVED)?._count._all ?? 0;
    const passed = recentRuns.filter((run) => run.status === 'passed').length;
    const parts = {
      coverage: percent(requirements.length - untested.length, requirements.length),
      passRate: percent(passed, recentRuns.length),
      stability:
        scriptsWithHistory === 0 ? null : 100 - (percent(flaky.length, scriptsWithHistory) ?? 0),
      reviewHealth: percent(casesApproved, casesTotal),
    };

    const limit = <T>(items: T[]) => items.slice(0, INSIGHT_LIST_LIMIT);
    return {
      qualityScore: weightedScore([
        { value: parts.coverage, weight: SCORE_WEIGHTS.coverage },
        { value: parts.passRate, weight: SCORE_WEIGHTS.passRate },
        { value: parts.stability, weight: SCORE_WEIGHTS.stability },
        { value: parts.reviewHealth, weight: SCORE_WEIGHTS.reviewHealth },
      ]),
      scoreParts: parts,
      untestedRequirements: limit(
        untested.map((requirement) => ({
          id: requirement.id,
          title: requirement.title,
          detail: `Priority ${requirement.priority}; no approved test cases`,
        })),
      ),
      flakyScripts: limit(flaky),
      failingScripts: limit(failing),
      staleScripts: limit(stale),
      pendingReviews: {
        scenarios: pendingScenarios,
        testCases: pendingCases,
        healingProposals: pendingProposals,
        draftDefects,
      },
      failureCategories: FAILURE_CATEGORIES.map((category) => ({
        category,
        count: categories.find((row) => row.category === category)?._count._all ?? 0,
      })),
      openDefectsBySeverity: DEFECT_SEVERITIES.map((severity) => ({
        severity,
        count: severities.find((row) => row.severity === severity)?._count._all ?? 0,
      })),
    };
  }
}

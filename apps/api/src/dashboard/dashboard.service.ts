import { Injectable } from '@nestjs/common';
import {
  DASHBOARD_FAILING_LIMIT,
  DASHBOARD_RECENT_RUNS,
  DASHBOARD_WINDOW_DAYS,
} from '@quality-intelligence/shared/tokens';
import {
  runListQuerySchema,
  type DashboardSummary,
  type RunTrendPoint,
} from '@quality-intelligence/shared/types';
import { DAY_MS } from '../common/constants';
import { PrismaService } from '../prisma/prisma.service';
import { RunsService } from '../runs/runs.service';

const APPROVED = 'approved';
const PASSED = 'passed';
const FAILED = 'failed';
const FINISHED: ('passed' | 'failed')[] = [PASSED, FAILED];
const PERCENT = 100;
const ISO_DATE_LENGTH = 10;

const percent = (part: number, whole: number) =>
  whole === 0 ? null : Math.round((part / whole) * PERCENT);

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly runs: RunsService,
  ) {}

  async summary(projectId: string): Promise<DashboardSummary> {
    const since = new Date(Date.now() - DASHBOARD_WINDOW_DAYS * DAY_MS);
    const [
      requirements,
      coveredRequirements,
      scenarios,
      approvedScenarios,
      testCases,
      approvedTestCases,
      scripts,
      runs,
      finishedRuns,
      outcomesByScript,
      latestRuns,
      recent,
    ] = await Promise.all([
      this.prisma.requirement.count({ where: { projectId } }),
      this.prisma.requirement.count({
        where: { projectId, scenarios: { some: { testCases: { some: { status: APPROVED } } } } },
      }),
      this.prisma.testScenario.count({ where: { projectId } }),
      this.prisma.testScenario.count({ where: { projectId, status: APPROVED } }),
      this.prisma.testCase.count({ where: { projectId } }),
      this.prisma.testCase.count({ where: { projectId, status: APPROVED } }),
      this.prisma.testScript.count({ where: { projectId, currentVersionId: { not: null } } }),
      this.prisma.testRun.count({ where: { projectId } }),
      this.prisma.testRun.findMany({
        where: { projectId, status: { in: FINISHED }, createdAt: { gte: since } },
        select: { status: true, createdAt: true },
      }),
      this.prisma.testRun.groupBy({
        by: ['scriptId', 'status'],
        where: { projectId, status: { in: FINISHED }, createdAt: { gte: since } },
      }),
      this.prisma.testRun.findMany({
        where: { projectId, status: { in: FINISHED } },
        distinct: ['scriptId'],
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          status: true,
          createdAt: true,
          scriptId: true,
          script: { select: { testCase: { select: { title: true } } } },
        },
      }),
      this.runs.list(projectId, runListQuerySchema.parse({ pageSize: DASHBOARD_RECENT_RUNS })),
    ]);

    const passed = finishedRuns.filter((run) => run.status === PASSED).length;
    const statusesByScript = new Map<string, Set<string>>();
    outcomesByScript.forEach(({ scriptId, status }) =>
      statusesByScript.set(scriptId, (statusesByScript.get(scriptId) ?? new Set()).add(status)),
    );

    return {
      counts: {
        requirements,
        scenarios,
        approvedScenarios,
        testCases,
        approvedTestCases,
        scripts,
        runs,
      },
      coveragePercent: percent(coveredRequirements, requirements),
      passRatePercent: percent(passed, finishedRuns.length),
      flakyScripts: [...statusesByScript.values()].filter((statuses) => statuses.size > 1).length,
      recentRuns: recent.items,
      failing: latestRuns
        .filter((run) => run.status === FAILED)
        .slice(0, DASHBOARD_FAILING_LIMIT)
        .map((run) => ({
          scriptId: run.scriptId,
          testCaseTitle: run.script.testCase.title,
          runId: run.id,
          failedAt: run.createdAt,
        })),
      trend: this.trend(finishedRuns, since),
    };
  }

  private trend(runs: { status: string; createdAt: Date }[], since: Date): RunTrendPoint[] {
    const days = new Map<string, RunTrendPoint>();
    for (let offset = 0; offset < DASHBOARD_WINDOW_DAYS; offset += 1) {
      const date = new Date(since.getTime() + (offset + 1) * DAY_MS)
        .toISOString()
        .slice(0, ISO_DATE_LENGTH);
      days.set(date, { date, passed: 0, failed: 0 });
    }
    runs.forEach((run) => {
      const point = days.get(run.createdAt.toISOString().slice(0, ISO_DATE_LENGTH));
      if (!point) return;
      if (run.status === PASSED) point.passed += 1;
      else point.failed += 1;
    });
    return [...days.values()];
  }
}

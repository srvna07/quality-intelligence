import { Injectable } from '@nestjs/common';
import {
  APPROVAL_KINDS,
  DEFECTS_ROUTE,
  TEST_CASES_ROUTE,
  TEST_SCENARIOS_ROUTE,
  TEST_SCRIPTS_ROUTE,
  type ApprovalKind,
} from '@quality-intelligence/shared/tokens';
import type { ApprovalItem, ApprovalQueue } from '@quality-intelligence/shared/types';
import { PrismaService } from '../prisma/prisma.service';

const PER_KIND = 50;

/**
 * One queue of everything an AI agent (or a colleague) produced that waits for a person:
 * draft scenarios and test cases, proposed script fixes and draft defects. Approving still
 * happens through each item's own endpoint, so every rule and audit entry stays in one place.
 */
@Injectable()
export class ApprovalsService {
  constructor(private readonly prisma: PrismaService) {}

  async queue(projectId: string): Promise<ApprovalQueue> {
    const [scenarios, testCases, fixes, defects] = await Promise.all([
      this.prisma.testScenario.findMany({
        where: { projectId, status: 'draft' },
        include: { requirement: { select: { title: true } } },
        orderBy: { createdAt: 'desc' },
        take: PER_KIND,
      }),
      this.prisma.testCase.findMany({
        where: { projectId, status: 'draft' },
        include: { scenario: { select: { title: true } } },
        orderBy: { createdAt: 'desc' },
        take: PER_KIND,
      }),
      this.prisma.healingProposal.findMany({
        where: { status: 'pending', script: { projectId } },
        include: { script: { select: { fileName: true } } },
        orderBy: { createdAt: 'desc' },
        take: PER_KIND,
      }),
      this.prisma.defect.findMany({
        where: { projectId, status: 'draft' },
        orderBy: { createdAt: 'desc' },
        take: PER_KIND,
      }),
    ]);

    const items: ApprovalItem[] = [
      ...scenarios.map((row) => ({
        kind: 'scenario' as const,
        id: row.id,
        title: row.title,
        detail: `For requirement: ${row.requirement.title}`,
        origin: row.origin,
        createdAt: row.createdAt,
        link: { route: TEST_SCENARIOS_ROUTE, param: row.requirementId },
      })),
      ...testCases.map((row) => ({
        kind: 'test_case' as const,
        id: row.id,
        title: row.title,
        detail: `For scenario: ${row.scenario.title}`,
        origin: row.origin,
        createdAt: row.createdAt,
        link: { route: TEST_CASES_ROUTE, param: row.scenarioId },
      })),
      ...fixes.map((row) => ({
        kind: 'script_fix' as const,
        id: row.id,
        title: row.fixSummary,
        detail: `${row.script.fileName}, ${row.confidence} confidence`,
        origin: 'ai' as const,
        createdAt: row.createdAt,
        link: { route: `${TEST_SCRIPTS_ROUTE}/${row.scriptId}`, param: null },
      })),
      ...defects.map((row) => ({
        kind: 'defect' as const,
        id: row.id,
        title: row.title,
        detail: `${row.severity} severity`,
        origin: row.origin,
        createdAt: row.createdAt,
        link: { route: DEFECTS_ROUTE, param: null },
      })),
    ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    // Counts cover everything waiting; the list shows the newest items of each kind.
    const [scenarioCount, testCaseCount, fixCount, defectCount] = await this.prisma.$transaction([
      this.prisma.testScenario.count({ where: { projectId, status: 'draft' } }),
      this.prisma.testCase.count({ where: { projectId, status: 'draft' } }),
      this.prisma.healingProposal.count({ where: { status: 'pending', script: { projectId } } }),
      this.prisma.defect.count({ where: { projectId, status: 'draft' } }),
    ]);
    const counts: Record<ApprovalKind, number> = {
      scenario: scenarioCount,
      test_case: testCaseCount,
      script_fix: fixCount,
      defect: defectCount,
    };
    const total = APPROVAL_KINDS.reduce((sum, kind) => sum + counts[kind], 0);
    return { counts, total, items };
  }
}

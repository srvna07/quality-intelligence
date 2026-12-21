import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import {
  DEFECT_STATUS_LABELS,
  DEFECT_TRANSITIONS,
  QUALITY_MESSAGES,
  type DefectStatus,
} from '@quality-intelligence/shared/tokens';
import {
  defectInputSchema,
  defectListQuerySchema,
  defectUpdateSchema,
  type Defect,
} from '@quality-intelligence/shared/types';
import { PrismaService } from '../prisma/prisma.service';

const defectInclude = {
  testCase: { select: { title: true } },
  requirement: { select: { title: true } },
  integration: { select: { name: true, provider: true } },
} satisfies Prisma.DefectInclude;

type DefectRow = Prisma.DefectGetPayload<{ include: typeof defectInclude }>;

const toDefect = (row: DefectRow): Defect => ({
  id: row.id,
  projectId: row.projectId,
  title: row.title,
  summary: row.summary,
  stepsToReproduce: row.stepsToReproduce,
  expectedResult: row.expectedResult,
  actualResult: row.actualResult,
  severity: row.severity,
  priority: row.priority,
  status: row.status,
  origin: row.origin,
  integrationId: row.integrationId,
  integrationName: row.integration?.name ?? null,
  integrationProvider: row.integration?.provider ?? null,
  externalId: row.externalId,
  externalUrl: row.externalUrl,
  raisedAt: row.raisedAt,
  runId: row.runId,
  testCaseId: row.testCaseId,
  testCaseTitle: row.testCase?.title ?? null,
  requirementId: row.requirementId,
  requirementTitle: row.requirement?.title ?? null,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

export interface AiDefectDraft {
  title: string;
  summary: string;
  stepsToReproduce: string[];
  expectedResult: string;
  actualResult: string;
  severity: Defect['severity'];
  runId: string;
  testCaseId: string | null;
  requirementId: string | null;
  createdById: string | null;
}

@Injectable()
export class DefectsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(projectId: string, query: z.output<typeof defectListQuerySchema>): Promise<Defect[]> {
    const rows = await this.prisma.defect.findMany({
      where: { projectId, status: query.status, severity: query.severity },
      include: defectInclude,
      orderBy: [{ createdAt: 'desc' }],
    });
    return rows.map(toDefect);
  }

  async get(projectId: string, defectId: string): Promise<Defect> {
    return toDefect(await this.findRow(projectId, defectId));
  }

  /** A defect a person raises by hand starts open; AI drafts start as draft for review. */
  async create(
    projectId: string,
    data: z.output<typeof defectInputSchema>,
    userId: string,
  ): Promise<Defect> {
    await this.assertLinks(projectId, data);
    const row = await this.prisma.defect.create({
      data: {
        projectId,
        title: data.title,
        summary: data.summary,
        stepsToReproduce: data.stepsToReproduce,
        expectedResult: data.expectedResult,
        actualResult: data.actualResult,
        severity: data.severity,
        priority: data.priority,
        testCaseId: data.testCaseId ?? null,
        requirementId: data.requirementId ?? null,
        runId: data.runId ?? null,
        status: 'open',
        origin: 'manual',
        createdById: userId,
      },
      include: defectInclude,
    });
    return toDefect(row);
  }

  /** Records where the bug now lives in the tracker. */
  async markRaised(
    projectId: string,
    defectId: string,
    link: { integrationId: string; externalId: string; externalUrl: string },
  ): Promise<Defect> {
    await this.findRow(projectId, defectId);
    const row = await this.prisma.defect.update({
      where: { id: defectId },
      data: { ...link, raisedAt: new Date() },
      include: defectInclude,
    });
    return toDefect(row);
  }

  async createDraft(projectId: string, draft: AiDefectDraft): Promise<Defect> {
    const row = await this.prisma.defect.create({
      data: { ...draft, projectId, status: 'draft', origin: 'ai' },
      include: defectInclude,
    });
    return toDefect(row);
  }

  async update(
    projectId: string,
    defectId: string,
    data: z.output<typeof defectUpdateSchema>,
  ): Promise<Defect> {
    await this.findRow(projectId, defectId);
    const row = await this.prisma.defect.update({
      where: { id: defectId },
      data,
      include: defectInclude,
    });
    return toDefect(row);
  }

  async setStatus(projectId: string, defectId: string, status: DefectStatus): Promise<Defect> {
    const current = await this.findRow(projectId, defectId);
    if (!DEFECT_TRANSITIONS[current.status].includes(status)) {
      throw new BadRequestException(
        QUALITY_MESSAGES.invalidTransition(
          DEFECT_STATUS_LABELS[current.status],
          DEFECT_STATUS_LABELS[status],
        ),
      );
    }
    // Only move the row if nobody changed its status in the meantime.
    const claimed = await this.prisma.defect.updateMany({
      where: { id: defectId, status: current.status },
      data: { status },
    });
    if (claimed.count === 0)
      throw new BadRequestException(
        QUALITY_MESSAGES.invalidTransition(
          DEFECT_STATUS_LABELS[current.status],
          DEFECT_STATUS_LABELS[status],
        ),
      );
    return this.get(projectId, defectId);
  }

  private async findRow(projectId: string, defectId: string): Promise<DefectRow> {
    const row = await this.prisma.defect.findFirst({
      where: { id: defectId, projectId },
      include: defectInclude,
    });
    if (!row) throw new NotFoundException(QUALITY_MESSAGES.defectNotFound);
    return row;
  }

  /** Linked items must belong to the same project. */
  private async assertLinks(
    projectId: string,
    data: { testCaseId?: string | null; requirementId?: string | null; runId?: string | null },
  ): Promise<void> {
    const checks = await Promise.all([
      data.testCaseId
        ? this.prisma.testCase.count({ where: { id: data.testCaseId, projectId } })
        : 1,
      data.requirementId
        ? this.prisma.requirement.count({ where: { id: data.requirementId, projectId } })
        : 1,
      data.runId ? this.prisma.testRun.count({ where: { id: data.runId, projectId } }) : 1,
    ]);
    if (checks.some((count) => count === 0)) {
      throw new NotFoundException(QUALITY_MESSAGES.defectNotFound);
    }
  }
}

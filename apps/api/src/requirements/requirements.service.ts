import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma, Requirement as RequirementRow } from '@prisma/client';
import { requirementSchema } from '@quality-intelligence/shared/types';
import type { RequirementSource } from '@quality-intelligence/shared/tokens';
import type { ExternalWorkItem } from '../integrations/connectors/connector.types';
import { REQUIREMENT_MESSAGES } from '@quality-intelligence/shared/tokens';
import type {
  Requirement,
  RequirementData,
  RequirementListQuery,
} from '@quality-intelligence/shared/types';
import { PrismaService } from '../prisma/prisma.service';

const commentsSchema = requirementSchema.shape.comments.unwrap().catch([]);
const relationsSchema = requirementSchema.shape.relations.unwrap().catch([]);

export const toRequirement = (row: RequirementRow): Requirement => ({
  ...row,
  comments: commentsSchema.parse(row.comments),
  relations: relationsSchema.parse(row.relations),
});

export interface ExternalUpsertResult {
  created: number;
  updated: number;
  requirements: Requirement[];
}

@Injectable()
export class RequirementsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    projectId: string,
    { search, source, integrationId, workItemType }: RequirementListQuery,
  ): Promise<Requirement[]> {
    const where: Prisma.RequirementWhereInput = { projectId, source, integrationId, workItemType };
    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { externalId: search },
        { tags: { has: search } },
      ];
    }
    const rows = await this.prisma.requirement.findMany({ where, orderBy: { updatedAt: 'desc' } });
    return rows.map(toRequirement);
  }

  async get(projectId: string, requirementId: string): Promise<Requirement> {
    const requirement = await this.prisma.requirement.findFirst({
      where: { id: requirementId, projectId },
    });
    if (!requirement) throw new NotFoundException(REQUIREMENT_MESSAGES.notFound);
    return toRequirement(requirement);
  }

  async create(projectId: string, data: RequirementData): Promise<Requirement> {
    return toRequirement(await this.prisma.requirement.create({ data: { ...data, projectId } }));
  }

  async update(
    projectId: string,
    requirementId: string,
    data: Partial<RequirementData>,
  ): Promise<Requirement> {
    await this.get(projectId, requirementId);
    return toRequirement(
      await this.prisma.requirement.update({ where: { id: requirementId }, data }),
    );
  }

  /**
   * Creates or updates work items synced from a tracker, keyed by integration and external id.
   * Text the team edited here is overwritten on the next sync, as the tracker is the source.
   */
  async upsertExternal(
    projectId: string,
    integrationId: string,
    source: Exclude<RequirementSource, 'manual'>,
    items: ExternalWorkItem[],
  ): Promise<ExternalUpsertResult> {
    if (items.length === 0) return { created: 0, updated: 0, requirements: [] };
    const existing = await this.prisma.requirement.findMany({
      where: { projectId, integrationId, externalId: { in: items.map((item) => item.externalId) } },
      select: { externalId: true },
    });
    const existingIds = new Set(existing.map((row) => row.externalId));

    const requirements = await this.prisma.$transaction(
      items.map(({ externalId, state, updatedAt, comments, relations, ...data }) => {
        const fields = {
          ...data,
          externalState: state,
          externalUpdatedAt: updatedAt,
          comments: comments as unknown as Prisma.InputJsonValue,
          relations: relations as unknown as Prisma.InputJsonValue,
        };
        return this.prisma.requirement.upsert({
          where: { projectId_integrationId_externalId: { projectId, integrationId, externalId } },
          create: { ...fields, projectId, integrationId, externalId, source },
          update: fields,
        });
      }),
    );

    const updated = items.filter((item) => existingIds.has(item.externalId)).length;
    return {
      created: items.length - updated,
      updated,
      requirements: requirements.map(toRequirement),
    };
  }
}

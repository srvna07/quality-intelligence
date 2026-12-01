import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { REQUIREMENT_MESSAGES } from '@quality-intelligence/shared/tokens';
import type {
  Requirement,
  RequirementData,
  RequirementListQuery,
} from '@quality-intelligence/shared/types';
import { PrismaService } from '../prisma/prisma.service';

export interface ExternalRequirement extends RequirementData {
  externalId: string;
  externalUrl: string;
}

export interface ExternalUpsertResult {
  created: number;
  updated: number;
  requirements: Requirement[];
}

const EXTERNAL_SOURCE = 'azure_devops';

@Injectable()
export class RequirementsService {
  constructor(private readonly prisma: PrismaService) {}

  list(projectId: string, { search }: RequirementListQuery): Promise<Requirement[]> {
    const where: Prisma.RequirementWhereInput = { projectId };
    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { externalId: search },
        { tags: { has: search } },
      ];
    }
    return this.prisma.requirement.findMany({ where, orderBy: { updatedAt: 'desc' } });
  }

  async get(projectId: string, requirementId: string): Promise<Requirement> {
    const requirement = await this.prisma.requirement.findFirst({
      where: { id: requirementId, projectId },
    });
    if (!requirement) throw new NotFoundException(REQUIREMENT_MESSAGES.notFound);
    return requirement;
  }

  create(projectId: string, data: RequirementData): Promise<Requirement> {
    return this.prisma.requirement.create({ data: { ...data, projectId } });
  }

  async update(
    projectId: string,
    requirementId: string,
    data: Partial<RequirementData>,
  ): Promise<Requirement> {
    await this.get(projectId, requirementId);
    return this.prisma.requirement.update({ where: { id: requirementId }, data });
  }

  async upsertExternal(
    projectId: string,
    items: ExternalRequirement[],
  ): Promise<ExternalUpsertResult> {
    const existing = await this.prisma.requirement.findMany({
      where: {
        projectId,
        source: EXTERNAL_SOURCE,
        externalId: { in: items.map((item) => item.externalId) },
      },
      select: { externalId: true },
    });
    const existingIds = new Set(existing.map((row) => row.externalId));

    const requirements = await this.prisma.$transaction(
      items.map(({ externalId, ...data }) =>
        this.prisma.requirement.upsert({
          where: {
            projectId_source_externalId: { projectId, source: EXTERNAL_SOURCE, externalId },
          },
          create: { ...data, projectId, externalId, source: EXTERNAL_SOURCE },
          update: data,
        }),
      ),
    );

    const updated = items.filter((item) => existingIds.has(item.externalId)).length;
    return { created: items.length - updated, updated, requirements };
  }
}

import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { SKILL_MESSAGES, type AiOutputSchemaName } from '@quality-intelligence/shared/tokens';
import type {
  SkillDetail,
  SkillSummary,
  SkillVersion,
  SkillVersionData,
} from '@quality-intelligence/shared/types';
import { PrismaService } from '../prisma/prisma.service';
import { parseSkillDocument, SkillDocumentError } from './skill-document';

const skillSelect = {
  id: true,
  slug: true,
  kind: true,
  name: true,
  description: true,
  isActive: true,
  activeVersionId: true,
  updatedAt: true,
  activeVersion: { select: { version: true, content: true } },
  versions: { select: { version: true }, orderBy: { version: 'desc' }, take: 1 },
} satisfies Prisma.SkillSelect;

type SkillRow = Prisma.SkillGetPayload<{ select: typeof skillSelect }>;
type SkillVersionRow = Prisma.SkillVersionGetPayload<object>;

export interface ActiveSkillPrompt {
  skillId: string;
  versionId: string;
  content: string;
  outputSchema: AiOutputSchemaName | null;
}

const toSummary = (row: SkillRow): SkillSummary => ({
  id: row.id,
  slug: row.slug,
  kind: row.kind,
  name: row.name,
  description: row.description,
  isActive: row.isActive,
  updatedAt: row.updatedAt,
  activeVersion: row.activeVersion?.version ?? null,
  latestVersion: row.versions[0]?.version ?? 1,
});

const toVersion = (row: SkillVersionRow): SkillVersion => ({
  ...row,
  outputSchema: row.outputSchema as AiOutputSchemaName | null,
});

@Injectable()
export class SkillsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(): Promise<SkillSummary[]> {
    const rows = await this.prisma.skill.findMany({
      select: skillSelect,
      orderBy: [{ kind: 'asc' }, { name: 'asc' }],
    });
    return rows.map(toSummary);
  }

  async get(skillId: string): Promise<SkillDetail> {
    const row = await this.findRow(skillId);
    return {
      ...toSummary(row),
      activeVersionId: row.activeVersionId,
      content: row.activeVersion?.content ?? '',
    };
  }

  async versions(skillId: string): Promise<SkillVersion[]> {
    await this.findRow(skillId);
    const rows = await this.prisma.skillVersion.findMany({
      where: { skillId },
      orderBy: { version: 'desc' },
    });
    return rows.map(toVersion);
  }

  async createVersion(skillId: string, data: SkillVersionData): Promise<SkillDetail> {
    await this.findRow(skillId);
    const frontmatter = this.parseFrontmatter(data.content);
    await this.prisma.$transaction(async (tx) => {
      const latest = await tx.skillVersion.findFirst({
        where: { skillId },
        orderBy: { version: 'desc' },
        select: { version: true },
      });
      const created = await tx.skillVersion.create({
        data: {
          skillId,
          version: (latest?.version ?? 0) + 1,
          content: data.content,
          outputSchema: frontmatter.outputSchema ?? null,
          changeNote: data.changeNote ?? null,
        },
      });
      await tx.skill.update({
        where: { id: skillId },
        data: {
          activeVersionId: created.id,
          name: frontmatter.name,
          description: frontmatter.description,
        },
      });
    });
    return this.get(skillId);
  }

  async setActive(skillId: string, isActive: boolean): Promise<SkillDetail> {
    await this.findRow(skillId);
    await this.prisma.skill.update({ where: { id: skillId }, data: { isActive } });
    return this.get(skillId);
  }

  async rollback(skillId: string, versionId: string): Promise<SkillDetail> {
    await this.findRow(skillId);
    const version = await this.prisma.skillVersion.findFirst({ where: { id: versionId, skillId } });
    if (!version) throw new NotFoundException(SKILL_MESSAGES.versionNotFound);
    const frontmatter = this.parseFrontmatter(version.content);
    await this.prisma.skill.update({
      where: { id: skillId },
      data: {
        activeVersionId: version.id,
        name: frontmatter.name,
        description: frontmatter.description,
      },
    });
    return this.get(skillId);
  }

  async getActivePrompt(slug: string): Promise<ActiveSkillPrompt> {
    const skill = await this.prisma.skill.findUnique({
      where: { slug },
      select: { id: true, name: true, isActive: true, activeVersion: true },
    });
    if (!skill?.activeVersion) throw new NotFoundException(SKILL_MESSAGES.notFound);
    if (!skill.isActive) throw new BadRequestException(SKILL_MESSAGES.inactive(skill.name));
    return {
      skillId: skill.id,
      versionId: skill.activeVersion.id,
      content: skill.activeVersion.content,
      outputSchema: skill.activeVersion.outputSchema as AiOutputSchemaName | null,
    };
  }

  private async findRow(skillId: string): Promise<SkillRow> {
    const row = await this.prisma.skill.findUnique({ where: { id: skillId }, select: skillSelect });
    if (!row) throw new NotFoundException(SKILL_MESSAGES.notFound);
    return row;
  }

  private parseFrontmatter(content: string) {
    try {
      return parseSkillDocument(content).frontmatter;
    } catch (error) {
      if (error instanceof SkillDocumentError) throw new BadRequestException(error.message);
      throw error;
    }
  }
}

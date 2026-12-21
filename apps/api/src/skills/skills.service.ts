import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma, SkillVersionStatus } from '@prisma/client';
import {
  AI_MESSAGES,
  SKILL_AGENTS,
  SKILL_AGENT_STAGES,
  SKILL_DOMAINS,
  SKILL_KINDS,
  SKILL_MESSAGES,
  agentForStage,
  type AiOutputSchemaName,
  type SkillStage,
} from '@quality-intelligence/shared/tokens';
import type {
  SkillCreateData,
  SkillDashboard,
  SkillDetail,
  SkillExport,
  SkillLibraryEvaluation,
  SkillQuality,
  SkillReference,
  SkillRouteResult,
  SkillSummary,
  SkillUsage,
  SkillVersion,
  SkillVersionData,
  UserProfile,
} from '@quality-intelligence/shared/types';
import { skillRouteRequestSchema } from '@quality-intelligence/shared/types';
import type { z } from 'zod';
import { PrismaService } from '../prisma/prisma.service';
import { SkillCatalogService } from './skill-catalog.service';
import {
  extractSections,
  parseSkillDocument,
  slugify,
  SkillDocumentError,
  type SkillDocument,
} from './skill-document';
import { SkillExecutionService } from './skill-execution.service';
import { assessSkillQuality } from './skill-quality';
import { routeSkills, type CatalogEntry } from './skill-router';
import { blockingFindings, scanSkillContent } from './skill-security';
import { SkillToolsService } from './skill-tools.service';

/** Who is asking, and the project they have selected (already access-checked). */
export interface SkillViewer {
  user: UserProfile;
  projectId: string | null;
}

export interface ActiveSkillPrompt {
  skillId: string;
  versionId: string;
  content: string;
  outputSchema: AiOutputSchemaName | null;
}

const RECENT_LIMIT = 6;
const TOP_LIMIT = 6;

const skillSelect = {
  id: true,
  slug: true,
  kind: true,
  name: true,
  description: true,
  isActive: true,
  isProtected: true,
  scope: true,
  organizationId: true,
  projectId: true,
  activeVersionId: true,
  updatedAt: true,
  activeVersion: { select: { id: true, version: true, content: true, status: true } },
  versions: {
    select: { id: true, version: true, content: true, status: true },
    orderBy: { version: 'desc' },
    take: 1,
  },
} satisfies Prisma.SkillSelect;

type SkillRow = Prisma.SkillGetPayload<{ select: typeof skillSelect }>;

const versionInclude = {
  createdBy: { select: { firstName: true, lastName: true } },
  reviewedBy: { select: { firstName: true, lastName: true } },
} satisfies Prisma.SkillVersionInclude;

type VersionRow = Prisma.SkillVersionGetPayload<{ include: typeof versionInclude }>;

const fullName = (person: { firstName: string; lastName: string } | null) =>
  person ? `${person.firstName} ${person.lastName}` : null;

const toVersion = (row: VersionRow): SkillVersion => ({
  id: row.id,
  skillId: row.skillId,
  version: row.version,
  content: row.content,
  outputSchema: row.outputSchema as AiOutputSchemaName | null,
  changeNote: row.changeNote,
  status: row.status,
  createdByName: fullName(row.createdBy),
  reviewedByName: fullName(row.reviewedBy),
  reviewedAt: row.reviewedAt,
  reviewNote: row.reviewNote,
  createdAt: row.createdAt,
});

const agentsFor = (stages: SkillStage[]) =>
  SKILL_AGENTS.filter((agent) => SKILL_AGENT_STAGES[agent].some((stage) => stages.includes(stage)));

/**
 * Platform skills (no organisation) are shared by every organisation, so only platform admins
 * may change them. An organisation's own skills are changed by its members with the matching
 * skills permission; skills:approve is what lets an edit go live without review.
 */
const canApprove = (user: UserProfile, organizationId: string | null) =>
  user.permissions.includes('skills:approve') &&
  (organizationId === null ? user.isPlatformAdmin : organizationId === user.organization.id);

@Injectable()
export class SkillsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalog: SkillCatalogService,
    private readonly executions: SkillExecutionService,
    private readonly tools: SkillToolsService,
  ) {}

  // ---------------------------------------------------------------- reading

  async list(viewer: SkillViewer): Promise<SkillSummary[]> {
    const rows = await this.prisma.skill.findMany({
      where: this.visibleWhere(viewer),
      select: skillSelect,
      orderBy: [{ kind: 'asc' }, { name: 'asc' }],
    });
    const [entries, stats, pending] = await Promise.all([
      this.catalog.entries(),
      this.executions.stats(
        viewer.user.organization.id,
        rows.map((row) => row.id),
      ),
      this.pendingSkillIds(
        viewer,
        rows.map((row) => row.id),
      ),
    ]);
    return rows.map((row) => {
      const entry = this.entryFor(row, entries);
      return this.toSummary(row, entry, entries, stats, pending);
    });
  }

  async get(viewer: SkillViewer, skillId: string): Promise<SkillDetail> {
    const row = await this.findRow(viewer, skillId);
    const [entries, stats, pending, toolMap] = await Promise.all([
      this.catalog.entries(),
      this.executions.stats(viewer.user.organization.id, [row.id]),
      this.pendingSkillIds(viewer, [row.id]),
      this.tools.statusMap(),
    ]);
    const entry = this.entryFor(row, entries);
    const summary = this.toSummary(row, entry, entries, stats, pending);
    const visible = entries.filter((other) => this.isVisible(viewer, other));
    const reference = (slug: string): SkillReference => {
      const other = visible.find((candidate) => candidate.slug === slug);
      return {
        slug,
        name: other?.name ?? null,
        id: other?.id ?? null,
        available: !!other?.isActive,
      };
    };
    const meta = entry?.meta;
    return {
      ...summary,
      activeVersionId: row.activeVersionId,
      content: row.activeVersion?.content ?? row.versions[0]?.content ?? '',
      keywords: meta?.keywords ?? [],
      standards: meta?.standards ?? [],
      inputs: meta?.inputs ?? [],
      dependsOn: (meta?.dependsOn ?? []).map(reference),
      usedBy: visible
        .filter((other) => (other.meta.dependsOn ?? []).includes(row.slug))
        .map((other) => reference(other.slug)),
      toolAvailability: (meta?.tools ?? []).flatMap((tool) => {
        const status = toolMap.get(tool);
        return status ? [status] : [];
      }),
    };
  }

  async versions(viewer: SkillViewer, skillId: string): Promise<SkillVersion[]> {
    await this.findRow(viewer, skillId);
    const rows = await this.prisma.skillVersion.findMany({
      where: { AND: [{ skillId }, this.versionsVisible(viewer)] },
      orderBy: { version: 'desc' },
      include: versionInclude,
    });
    return rows.map(toVersion);
  }

  async usage(viewer: SkillViewer, skillId: string): Promise<SkillUsage> {
    const row = await this.findRow(viewer, skillId);
    const [stats, recent] = await Promise.all([
      this.executions.stats(viewer.user.organization.id, [row.id]),
      this.executions.recent(viewer.user.organization.id, row.id),
    ]);
    return { stats: this.executions.statsFor(stats, row.id), recent };
  }

  async quality(viewer: SkillViewer, skillId: string): Promise<SkillQuality> {
    const row = await this.findRow(viewer, skillId);
    const entries = await this.catalog.entries();
    const entry = this.entryFor(row, entries);
    if (!entry) throw new BadRequestException(SKILL_MESSAGES.frontmatterMissing);
    return this.assess(entry, entries);
  }

  async dashboard(viewer: SkillViewer): Promise<SkillDashboard> {
    const summaries = await this.list(viewer);
    const totals = await this.executions.recentTotals(viewer.user.organization.id);
    const needsReview = summaries.flatMap((skill) => {
      if (skill.pendingReview)
        return [{ id: skill.id, name: skill.name, reason: 'A version is waiting for review' }];
      if (skill.qualityScore < 60) {
        return [
          { id: skill.id, name: skill.name, reason: `Quality score is ${skill.qualityScore}` },
        ];
      }
      const { executions, failed } = skill.usage;
      if (executions >= 5 && failed / executions > 0.3) {
        return [
          { id: skill.id, name: skill.name, reason: `${failed} of ${executions} runs failed` },
        ];
      }
      return [];
    });
    return {
      total: summaries.length,
      active: summaries.filter((skill) => skill.isActive).length,
      inactive: summaries.filter((skill) => !skill.isActive).length,
      byKind: SKILL_KINDS.map((kind) => ({
        kind,
        count: summaries.filter((skill) => skill.kind === kind).length,
      })),
      byDomain: SKILL_DOMAINS.map((domain) => ({
        domain,
        count: summaries.filter((skill) => skill.domain === domain).length,
      })).filter((item) => item.count > 0),
      executions30d: totals.executions,
      successRate: totals.successRate,
      topUsed: summaries
        .filter((skill) => skill.usage.executions > 0)
        .sort((a, b) => b.usage.executions - a.usage.executions)
        .slice(0, TOP_LIMIT)
        .map((skill) => ({ id: skill.id, name: skill.name, count: skill.usage.executions })),
      recentlyUpdated: [...summaries]
        .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
        .slice(0, RECENT_LIMIT)
        .map((skill) => ({ id: skill.id, name: skill.name, updatedAt: skill.updatedAt })),
      needsReview,
    };
  }

  /** Shows which knowledge skills an agent would load for this input, and why. */
  async route(
    viewer: SkillViewer,
    request: z.output<typeof skillRouteRequestSchema>,
  ): Promise<SkillRouteResult> {
    const [entries, toolMap] = await Promise.all([this.catalog.entries(), this.tools.statusMap()]);
    const outcome = routeSkills(entries, {
      stage: request.stage,
      text: request.text,
      tags: request.tags,
      priority: request.priority ?? null,
      projectId: viewer.projectId,
      organizationId: viewer.user.organization.id,
    });
    return {
      stage: request.stage,
      agent: agentForStage(request.stage),
      considered: outcome.considered,
      promptChars: outcome.promptChars,
      selected: outcome.selected.map((item) => ({
        id: item.entry.id,
        slug: item.entry.slug,
        name: item.entry.name,
        domain: item.entry.meta.domain ?? null,
        score: item.score,
        reasons: item.reasons,
        requiredBy: item.requiredBy,
        tools: (item.entry.meta.tools ?? []).flatMap((tool) => {
          const status = toolMap.get(tool);
          return status ? [status] : [];
        }),
      })),
    };
  }

  /** Runs every skill's routing samples through the router and reports the misses. */
  async evaluation(viewer: SkillViewer): Promise<SkillLibraryEvaluation> {
    const entries = (await this.catalog.entries()).filter((entry) => this.isVisible(viewer, entry));
    const qualities = entries.map((entry) => this.assess(entry, entries));
    const failures = qualities.flatMap((quality) => {
      const entry = entries.find((candidate) => candidate.id === quality.skillId)!;
      return quality.evaluations
        .filter((evaluation) => !evaluation.selected)
        .map((evaluation) => ({
          skillId: entry.id,
          name: entry.name,
          stage: evaluation.stage,
          input: evaluation.input,
        }));
    });
    const cases = qualities.reduce((sum, quality) => sum + quality.evaluations.length, 0);
    const average =
      qualities.length > 0
        ? qualities.reduce((sum, quality) => sum + quality.score, 0) / qualities.length
        : 0;
    return {
      skills: entries.length,
      cases,
      passed: cases - failures.length,
      averageQuality: Math.round(average * 10) / 10,
      failures,
    };
  }

  async export(viewer: SkillViewer, skillId: string): Promise<SkillExport> {
    const row = await this.findRow(viewer, skillId);
    return {
      exportedAt: new Date(),
      skills: [
        {
          slug: row.slug,
          kind: row.kind,
          content: row.activeVersion?.content ?? row.versions[0]?.content ?? '',
        },
      ],
    };
  }

  async exportAll(viewer: SkillViewer): Promise<SkillExport> {
    const rows = await this.prisma.skill.findMany({
      where: this.visibleWhere(viewer),
      select: skillSelect,
      orderBy: { slug: 'asc' },
    });
    return {
      exportedAt: new Date(),
      skills: rows.map((row) => ({
        slug: row.slug,
        kind: row.kind,
        content: row.activeVersion?.content ?? row.versions[0]?.content ?? '',
      })),
    };
  }

  // ---------------------------------------------------------------- writing

  /** Creates a custom knowledge skill. Imported content always waits for an admin's review. */
  async create(viewer: SkillViewer, data: SkillCreateData, imported = false): Promise<SkillDetail> {
    const document = this.parse(data.content);
    if (document.frontmatter.outputSchema)
      throw new BadRequestException(SKILL_MESSAGES.knowledgeOnly);
    this.refuseBlocked(data.content);
    if (
      data.scope === 'project' &&
      (!viewer.projectId ||
        (await this.prisma.project.count({ where: { id: viewer.projectId } })) === 0)
    ) {
      throw new BadRequestException(SKILL_MESSAGES.projectRequired);
    }
    const reviewed =
      !imported &&
      (data.scope === 'project' || canApprove(viewer.user, viewer.user.organization.id));
    const slug = await this.uniqueSlug(document.frontmatter.name);
    const skill = await this.prisma.$transaction(async (tx) => {
      const created = await tx.skill.create({
        data: {
          slug,
          kind: 'knowledge',
          name: document.frontmatter.name,
          description: document.frontmatter.description,
          scope: data.scope,
          organizationId: viewer.user.organization.id,
          projectId: data.scope === 'project' ? viewer.projectId : null,
        },
      });
      const version = await tx.skillVersion.create({
        data: {
          skillId: created.id,
          version: 1,
          content: data.content,
          changeNote: data.changeNote ?? (imported ? 'Imported' : 'Created'),
          status: reviewed ? 'approved' : 'pending_review',
          createdById: viewer.user.id,
        },
      });
      if (reviewed) {
        await tx.skill.update({ where: { id: created.id }, data: { activeVersionId: version.id } });
      }
      return created;
    });
    this.catalog.invalidate();
    return this.get(viewer, skill.id);
  }

  async createVersion(
    viewer: SkillViewer,
    skillId: string,
    data: SkillVersionData,
  ): Promise<SkillDetail> {
    const row = await this.findRow(viewer, skillId);
    const document = this.parse(data.content);
    this.checkKind(row, document);
    this.refuseBlocked(data.content);
    const status: SkillVersionStatus = this.needsReview(viewer, row)
      ? 'pending_review'
      : 'approved';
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
          outputSchema: document.frontmatter.outputSchema ?? null,
          changeNote: data.changeNote ?? null,
          status,
          createdById: viewer.user.id,
        },
      });
      if (status === 'approved') {
        await tx.skill.update({
          where: { id: skillId },
          data: {
            activeVersionId: created.id,
            name: document.frontmatter.name,
            description: document.frontmatter.description,
          },
        });
      }
    });
    this.catalog.invalidate();
    return this.get(viewer, skillId);
  }

  async review(
    viewer: SkillViewer,
    skillId: string,
    versionId: string,
    decision: 'approved' | 'rejected',
    note: string | null,
  ): Promise<SkillDetail> {
    const row = await this.findRow(viewer, skillId);
    if (!canApprove(viewer.user, row.organizationId)) {
      throw new ForbiddenException(SKILL_MESSAGES.sharedForbidden);
    }
    const version = await this.prisma.skillVersion.findFirst({ where: { id: versionId, skillId } });
    if (!version) throw new NotFoundException(SKILL_MESSAGES.versionNotFound);
    if (version.status !== 'pending_review')
      throw new ConflictException(SKILL_MESSAGES.versionNotPending);
    if (decision === 'approved') this.refuseBlocked(version.content);
    const frontmatter = this.parse(version.content).frontmatter;
    await this.prisma.$transaction(async (tx) => {
      await tx.skillVersion.update({
        where: { id: versionId },
        data: {
          status: decision,
          reviewedById: viewer.user.id,
          reviewedAt: new Date(),
          reviewNote: note,
        },
      });
      if (decision === 'approved') {
        await tx.skill.update({
          where: { id: skillId },
          data: {
            activeVersionId: versionId,
            name: frontmatter.name,
            description: frontmatter.description,
          },
        });
      }
    });
    this.catalog.invalidate();
    return this.get(viewer, skillId);
  }

  async setActive(viewer: SkillViewer, skillId: string, isActive: boolean): Promise<SkillDetail> {
    const row = await this.findRow(viewer, skillId);
    // Switching a platform skill off stops the AI steps that need it, so only admins may.
    this.assertCanChange(viewer, row);
    if (row.isProtected && !isActive && !canApprove(viewer.user, row.organizationId)) {
      throw new ForbiddenException(SKILL_MESSAGES.sharedForbidden);
    }
    await this.prisma.skill.update({ where: { id: skillId }, data: { isActive } });
    this.catalog.invalidate();
    return this.get(viewer, skillId);
  }

  async rollback(viewer: SkillViewer, skillId: string, versionId: string): Promise<SkillDetail> {
    const row = await this.findRow(viewer, skillId);
    const version = await this.prisma.skillVersion.findFirst({
      where: { id: versionId, skillId, status: 'approved' },
    });
    if (!version) throw new NotFoundException(SKILL_MESSAGES.versionNotFound);
    this.assertCanChange(viewer, row);
    if (this.needsReview(viewer, row)) throw new ForbiddenException(SKILL_MESSAGES.sharedForbidden);
    const frontmatter = this.parse(version.content).frontmatter;
    await this.prisma.skill.update({
      where: { id: skillId },
      data: {
        activeVersionId: version.id,
        name: frontmatter.name,
        description: frontmatter.description,
      },
    });
    this.catalog.invalidate();
    return this.get(viewer, skillId);
  }

  // ---------------------------------------------------------------- used by AI steps

  async getActivePrompt(slug: string): Promise<ActiveSkillPrompt> {
    const skill = await this.prisma.skill.findUnique({
      where: { slug },
      select: { id: true, name: true, isActive: true, activeVersion: true },
    });
    if (!skill?.activeVersion || skill.activeVersion.status !== 'approved') {
      throw new NotFoundException(SKILL_MESSAGES.notFound);
    }
    if (!skill.isActive) throw new BadRequestException(SKILL_MESSAGES.inactive(skill.name));
    return {
      skillId: skill.id,
      versionId: skill.activeVersion.id,
      content: skill.activeVersion.content,
      outputSchema: skill.activeVersion.outputSchema as AiOutputSchemaName | null,
    };
  }

  // ---------------------------------------------------------------- helpers

  private readonly qualityCache = new WeakMap<CatalogEntry[], Map<string, SkillQuality>>();

  /** Quality is cached per catalog snapshot, since scoring runs the router for every sample. */
  private assess(entry: CatalogEntry, entries: CatalogEntry[]): SkillQuality {
    let cache = this.qualityCache.get(entries);
    if (!cache) {
      cache = new Map();
      this.qualityCache.set(entries, cache);
    }
    const key = `${entry.id}:${entry.versionId}`;
    const cached = cache.get(key);
    if (cached) return cached;
    const quality = this.computeQuality(entry, entries);
    cache.set(key, quality);
    return quality;
  }

  private computeQuality(entry: CatalogEntry, entries: CatalogEntry[]): SkillQuality {
    // A skill waiting for review is not routable yet, so its samples are not run.
    const routable = entries.includes(entry);
    const samples = routable ? (entry.meta.evaluation ?? []) : [];
    const evaluations = samples.map((sample) => {
      const outcome = routeSkills(entries, {
        stage: sample.stage,
        text: sample.input,
        projectId: entry.projectId,
      });
      const index = outcome.selected.findIndex((item) => item.entry.id === entry.id);
      return {
        stage: sample.stage,
        input: sample.input,
        selected: index >= 0,
        rank: index >= 0 ? index + 1 : null,
      };
    });
    return assessSkillQuality(entry, scanSkillContent(`${entry.body}`), evaluations);
  }

  /** Active approved entry from the catalog, or the latest version parsed (pending skills). */
  private entryFor(row: SkillRow, entries: CatalogEntry[]): CatalogEntry | null {
    const cached = entries.find((entry) => entry.id === row.id);
    if (cached) return cached;
    const version = row.activeVersion ?? row.versions[0];
    if (!version) return null;
    try {
      const { frontmatter, body } = parseSkillDocument(version.content);
      return {
        id: row.id,
        slug: row.slug,
        kind: row.kind,
        name: row.name,
        description: row.description,
        isActive: row.isActive,
        isProtected: row.isProtected,
        scope: row.scope,
        organizationId: row.organizationId,
        projectId: row.projectId,
        versionId: version.id,
        version: version.version,
        updatedAt: row.updatedAt,
        meta: frontmatter,
        body,
        sections: extractSections(body),
      };
    } catch {
      return null;
    }
  }

  private toSummary(
    row: SkillRow,
    entry: CatalogEntry | null,
    entries: CatalogEntry[],
    stats: Map<string, SkillSummary['usage']>,
    pending: Set<string>,
  ): SkillSummary {
    const stages =
      entry?.meta.stages ?? (entry && entry.kind === 'skill' ? [row.slug as SkillStage] : []);
    return {
      id: row.id,
      slug: row.slug,
      kind: row.kind,
      name: row.name,
      description: row.description,
      isActive: row.isActive,
      updatedAt: row.updatedAt,
      activeVersion: row.activeVersion?.version ?? null,
      latestVersion: row.versions[0]?.version ?? 1,
      domain: entry?.meta.domain ?? null,
      category: entry?.meta.category ?? null,
      scope: row.scope,
      projectId: row.projectId,
      isProtected: row.isProtected,
      stages,
      agents: agentsFor(stages),
      tools: entry?.meta.tools ?? [],
      pendingReview: pending.has(row.id),
      qualityScore: entry ? this.assess(entry, entries).score : 0,
      usage: this.executions.statsFor(stats, row.id),
    };
  }

  private async pendingSkillIds(viewer: SkillViewer, skillIds: string[]): Promise<Set<string>> {
    const rows = await this.prisma.skillVersion.findMany({
      where: {
        AND: [
          { skillId: { in: skillIds }, status: 'pending_review' },
          this.versionsVisible(viewer),
        ],
      },
      select: { skillId: true },
      distinct: ['skillId'],
    });
    return new Set(rows.map((row) => row.skillId));
  }

  /**
   * Proposed versions of a platform skill stay inside the proposing organisation until a
   * platform administrator reviews them: other organisations see only approved versions.
   */
  private versionsVisible(viewer: SkillViewer): Prisma.SkillVersionWhereInput {
    if (viewer.user.isPlatformAdmin) return {};
    const organizationId = viewer.user.organization.id;
    return {
      OR: [
        { status: 'approved' },
        { skill: { organizationId } },
        { createdBy: { membership: { organizationId } } },
      ],
    };
  }

  /** Platform skills plus the viewer's organisation's own; never another organisation's. */
  private visibleWhere(viewer: SkillViewer): Prisma.SkillWhereInput {
    const organization = {
      OR: [{ organizationId: null }, { organizationId: viewer.user.organization.id }],
    };
    return viewer.projectId
      ? {
          AND: [
            organization,
            { OR: [{ scope: 'shared' }, { scope: 'project', projectId: viewer.projectId }] },
          ],
        }
      : { AND: [organization, { scope: 'shared' }] };
  }

  private isVisible(viewer: SkillViewer, entry: CatalogEntry) {
    const inOrganization =
      entry.organizationId === null || entry.organizationId === viewer.user.organization.id;
    return (
      inOrganization &&
      (entry.scope === 'shared' || (!!viewer.projectId && entry.projectId === viewer.projectId))
    );
  }

  /** Edits to shared skills by someone who cannot approve them wait for review. */
  private needsReview(viewer: SkillViewer, row: SkillRow) {
    return row.scope === 'shared' && !canApprove(viewer.user, row.organizationId);
  }

  /**
   * Switching a platform skill on or off, or rolling it back, affects every organisation, so
   * only platform admins may. Anyone with skills:edit can still propose a new version.
   */
  private assertCanChange(viewer: SkillViewer, row: SkillRow) {
    if (row.organizationId === null && !viewer.user.isPlatformAdmin) {
      throw new ForbiddenException(SKILL_MESSAGES.platformSkill);
    }
  }

  private checkKind(row: SkillRow, document: SkillDocument) {
    const schema = document.frontmatter.outputSchema ?? null;
    if (row.kind === 'skill') {
      const current = parseSkillDocument(
        row.activeVersion?.content ?? row.versions[0]?.content ?? document.body,
      ).frontmatter.outputSchema;
      if (schema !== current) {
        throw new BadRequestException(AI_MESSAGES.skillSchemaMismatch(row.slug, current ?? 'none'));
      }
    } else if (schema) {
      throw new BadRequestException(SKILL_MESSAGES.knowledgeOnly);
    }
  }

  private refuseBlocked(content: string) {
    const blocked = blockingFindings(scanSkillContent(content));
    if (blocked.length > 0) {
      throw new BadRequestException(
        SKILL_MESSAGES.blockedContent(blocked.map((finding) => finding.message).join('; ')),
      );
    }
  }

  private async uniqueSlug(name: string): Promise<string> {
    const base = slugify(name) || 'custom-skill';
    for (let attempt = 1; attempt < 50; attempt += 1) {
      const slug = attempt === 1 ? base : `${base}-${attempt}`;
      const taken = await this.prisma.skill.count({ where: { slug } });
      if (taken === 0) return slug;
    }
    throw new ConflictException(SKILL_MESSAGES.slugTaken);
  }

  private async findRow(viewer: SkillViewer, skillId: string): Promise<SkillRow> {
    const row = await this.prisma.skill.findFirst({
      where: { id: skillId, ...this.visibleWhere(viewer) },
      select: skillSelect,
    });
    if (!row) throw new NotFoundException(SKILL_MESSAGES.notFound);
    return row;
  }

  private parse(content: string): SkillDocument {
    try {
      return parseSkillDocument(content);
    } catch (error) {
      if (error instanceof SkillDocumentError) throw new BadRequestException(error.message);
      throw error;
    }
  }
}

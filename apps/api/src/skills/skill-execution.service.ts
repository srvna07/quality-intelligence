import { Injectable, Logger } from '@nestjs/common';
import type { SkillStage } from '@quality-intelligence/shared/tokens';
import type { SkillExecution, SkillUsageStats } from '@quality-intelligence/shared/types';
import type { SkillUse } from '../ai/llm.types';
import { PrismaService } from '../prisma/prisma.service';

const RECENT_LIMIT = 25;
const DAY_MS = 24 * 60 * 60 * 1000;

const emptyStats = (): SkillUsageStats => ({
  executions: 0,
  succeeded: 0,
  failed: 0,
  lastUsedAt: null,
});

/** Records which skills each AI step loaded and how the step ended, and reports on it. */
@Injectable()
export class SkillExecutionService {
  private readonly logger = new Logger(SkillExecutionService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Loads outside an AI job have no outcome to wait for; they are recorded as loaded. */
  async recordLoaded(uses: SkillUse[], projectId: string | null): Promise<void> {
    if (uses.length === 0) return;
    await this.prisma.skillExecution
      .createMany({ data: uses.map((use) => ({ ...use, status: 'loaded' as const, projectId })) })
      .catch((error: unknown) => {
        this.logger.warn(`Skill executions were not saved: ${(error as Error).message}`);
      });
  }

  /** Usage counts only from the organisation's own projects, never another organisation's. */
  async stats(organizationId: string, skillIds?: string[]): Promise<Map<string, SkillUsageStats>> {
    const where = {
      project: { organizationId },
      ...(skillIds ? { skillId: { in: skillIds } } : {}),
    };
    const [byStatus, latest] = await Promise.all([
      this.prisma.skillExecution.groupBy({
        by: ['skillId', 'status'],
        where,
        _count: { _all: true },
      }),
      this.prisma.skillExecution.groupBy({ by: ['skillId'], where, _max: { createdAt: true } }),
    ]);
    const stats = new Map<string, SkillUsageStats>();
    const get = (skillId: string) => {
      let value = stats.get(skillId);
      if (!value) {
        value = emptyStats();
        stats.set(skillId, value);
      }
      return value;
    };
    for (const row of byStatus) {
      const value = get(row.skillId);
      value.executions += row._count._all;
      if (row.status === 'succeeded') value.succeeded += row._count._all;
      if (row.status === 'failed') value.failed += row._count._all;
    }
    for (const row of latest) get(row.skillId).lastUsedAt = row._max.createdAt;
    return stats;
  }

  statsFor(stats: Map<string, SkillUsageStats>, skillId: string): SkillUsageStats {
    return stats.get(skillId) ?? emptyStats();
  }

  async recent(organizationId: string, skillId: string): Promise<SkillExecution[]> {
    const rows = await this.prisma.skillExecution.findMany({
      where: { skillId, project: { organizationId } },
      orderBy: { createdAt: 'desc' },
      take: RECENT_LIMIT,
      include: { version: { select: { version: true } } },
    });
    return rows.map((row) => ({
      id: row.id,
      skillId: row.skillId,
      version: row.version?.version ?? null,
      stage: row.stage as SkillStage,
      role: row.role,
      status: row.status,
      score: row.score,
      reasons: Array.isArray(row.reasons) ? (row.reasons as string[]) : [],
      aiJobId: row.aiJobId,
      projectId: row.projectId,
      createdAt: row.createdAt,
    }));
  }

  /** Executions in the last 30 days, and the share of finished ones that succeeded. */
  async recentTotals(
    organizationId: string,
    days = 30,
  ): Promise<{ executions: number; successRate: number | null }> {
    const since = new Date(Date.now() - days * DAY_MS);
    const rows = await this.prisma.skillExecution.groupBy({
      by: ['status'],
      where: { createdAt: { gte: since }, project: { organizationId } },
      _count: { _all: true },
    });
    const count = (status: string) => rows.find((row) => row.status === status)?._count._all ?? 0;
    const executions = rows.reduce((sum, row) => sum + row._count._all, 0);
    const finished = count('succeeded') + count('failed');
    return {
      executions,
      successRate: finished > 0 ? Math.round((count('succeeded') / finished) * 1000) / 10 : null,
    };
  }
}

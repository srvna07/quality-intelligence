import {
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { LlmUsage } from '../ai/llm.types';
import { Prisma, type AiJob as AiJobRow } from '@prisma/client';
import { z } from 'zod';
import {
  AI_JOB_FAST_FAIL_MS,
  AI_JOB_MESSAGES,
  AI_MESSAGES,
  type AiJobKind,
} from '@quality-intelligence/shared/tokens';
import {
  aiJobErrorSchema,
  aiJobListQuerySchema,
  aiJobSummarySchema,
  type AiBudget,
  type AiJob,
  type AiJobError,
  type AiJobPage,
} from '@quality-intelligence/shared/types';
import { getConfig } from '../common/config/env.config';
import { errorSummary } from '../common/utils/error-summary.util';
import { trackLlmUsage } from '../ai/llm-usage.context';
import { currentUserId } from '../common/logging/request-context';
import { PrismaService } from '../prisma/prisma.service';

export interface StartJobOptions {
  /** The requirement, test case, run or other item the job works on. */
  subjectId?: string | null;
  userId?: string | null;
}

const toJobError = (error: unknown): AiJobError => {
  if (error instanceof HttpException) {
    const response = error.getResponse();
    const message =
      typeof response === 'object' && response !== null && 'message' in response
        ? String((response as { message: unknown }).message)
        : error.message;
    return { status: error.getStatus(), message };
  }
  return { status: HttpStatus.BAD_GATEWAY, message: AI_MESSAGES.failed };
};

const toJsonValue = (value: unknown): Prisma.InputJsonValue | typeof Prisma.JsonNull =>
  value === undefined || value === null
    ? Prisma.JsonNull
    : (JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue);

const toJob = (row: AiJobRow, createdByEmail?: string | null): AiJob => ({
  id: row.id,
  kind: row.kind as AiJobKind,
  status: row.status,
  result: row.result ?? null,
  error: aiJobErrorSchema.nullable().catch(null).parse(row.error),
  createdAt: row.createdAt,
  finishedAt: row.finishedAt,
  subjectId: row.subjectId,
  model: row.model,
  llmCalls: row.llmCalls,
  promptTokens: row.promptTokens,
  completionTokens: row.completionTokens,
  llmRetries: row.llmRetries,
  costUsd: row.costUsd,
  durationMs: row.durationMs,
  createdByEmail: createdByEmail ?? null,
});

const TOKENS_PER_MILLION = 1_000_000;

/** Estimated cost from the configured prices; null when no price is configured. */
export function estimateCostUsd(promptTokens: number, completionTokens: number): number | null {
  const { LLM_PRICE_INPUT_PER_MTOK: input, LLM_PRICE_OUTPUT_PER_MTOK: output } = getConfig();
  if (input === 0 && output === 0) return null;
  return (promptTokens * input + completionTokens * output) / TOKENS_PER_MILLION;
}

const startOfMonthUtc = (now = new Date()) =>
  new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

/**
 * Runs long AI work in the background and keeps its state in the database, so a job survives
 * a page refresh, can be polled from any API instance and leaves a usage record behind.
 * Work runs in this process; on restart, jobs that were running are marked as interrupted.
 */
@Injectable()
export class AiJobsService implements OnModuleInit {
  private readonly logger = new Logger(AiJobsService.name);
  private running = 0;

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit(): Promise<void> {
    const { count } = await this.prisma.aiJob.updateMany({
      where: { status: 'running' },
      data: {
        status: 'failed',
        finishedAt: new Date(),
        error: { status: HttpStatus.SERVICE_UNAVAILABLE, message: AI_JOB_MESSAGES.interrupted },
      },
    });
    if (count > 0) this.logger.warn(`Marked ${count} interrupted AI jobs as failed`);
  }

  async start(
    projectId: string,
    kind: AiJobKind,
    work: () => Promise<unknown>,
    options: StartJobOptions = {},
  ): Promise<AiJob> {
    if (this.running >= getConfig().AI_JOB_CONCURRENCY) {
      throw new ServiceUnavailableException(AI_JOB_MESSAGES.queueFull);
    }
    const budget = await this.budget(projectId);
    if (budget.monthlyTokenLimit !== null && budget.usedThisMonth >= budget.monthlyTokenLimit) {
      throw new HttpException(
        AI_JOB_MESSAGES.budgetExceeded(budget.monthlyTokenLimit),
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    const row = await this.prisma.aiJob.create({
      data: {
        projectId,
        kind,
        subjectId: options.subjectId ?? null,
        createdById: options.userId ?? currentUserId(),
      },
    });
    const startedAt = Date.now();
    this.running += 1;

    const tracked = trackLlmUsage(work);
    const settled = tracked.result.then(
      async (result) => {
        await this.finish(row.id, projectId, startedAt, tracked.usage, {
          status: 'succeeded',
          result,
        });
        return null;
      },
      async (error: unknown) => {
        this.logger.warn(`${kind} job ${row.id} failed: ${errorSummary(error)}`);
        await this.finish(row.id, projectId, startedAt, tracked.usage, {
          status: 'failed',
          error: toJobError(error),
        });
        return error;
      },
    );

    const early = await Promise.race([
      settled,
      new Promise<null>((resolve) => setTimeout(() => resolve(null), AI_JOB_FAST_FAIL_MS)),
    ]);
    // Requests the server rejects outright (not configured, busy, not found) fail the HTTP call
    // itself, as the synchronous endpoints did, instead of becoming a job to poll.
    if (early instanceof HttpException) {
      await this.prisma.aiJob.delete({ where: { id: row.id } }).catch(() => undefined);
      throw early;
    }
    return this.get(projectId, row.id);
  }

  async get(projectId: string, jobId: string): Promise<AiJob> {
    const row = await this.prisma.aiJob.findFirst({ where: { id: jobId, projectId } });
    if (!row) throw new NotFoundException(AI_JOB_MESSAGES.notFound);
    return toJob(row);
  }

  async list(projectId: string, query: z.output<typeof aiJobListQuerySchema>): Promise<AiJobPage> {
    const where: Prisma.AiJobWhereInput = { projectId, kind: query.kind, status: query.status };
    const [total, rows, sums, failed] = await this.prisma.$transaction([
      this.prisma.aiJob.count({ where }),
      this.prisma.aiJob.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.aiJob.aggregate({
        where: { projectId },
        _count: { _all: true },
        _sum: {
          llmCalls: true,
          promptTokens: true,
          completionTokens: true,
          llmRetries: true,
          costUsd: true,
        },
      }),
      this.prisma.aiJob.count({ where: { projectId, status: 'failed' } }),
    ]);
    const userIds = [...new Set(rows.flatMap((row) => (row.createdById ? [row.createdById] : [])))];
    const users = await this.prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, email: true },
    });
    const emails = new Map(users.map((user) => [user.id, user.email]));
    return {
      items: rows.map((row) =>
        aiJobSummarySchema.parse(toJob(row, row.createdById ? emails.get(row.createdById) : null)),
      ),
      total,
      page: query.page,
      pageSize: query.pageSize,
      totals: {
        jobs: sums._count._all,
        failed,
        llmCalls: sums._sum.llmCalls ?? 0,
        promptTokens: sums._sum.promptTokens ?? 0,
        completionTokens: sums._sum.completionTokens ?? 0,
        llmRetries: sums._sum.llmRetries ?? 0,
        costUsd: sums._sum.costUsd ?? null,
      },
      budget: await this.budget(projectId),
    };
  }

  /** The project's monthly token budget and what it has used since the 1st (UTC). */
  async budget(projectId: string): Promise<AiBudget> {
    const [project, used] = await Promise.all([
      this.prisma.project.findUnique({
        where: { id: projectId },
        select: { aiMonthlyTokenLimit: true },
      }),
      this.prisma.aiJob.aggregate({
        where: { projectId, createdAt: { gte: startOfMonthUtc() } },
        _sum: { promptTokens: true, completionTokens: true },
      }),
    ]);
    const fallback = getConfig().AI_PROJECT_MONTHLY_TOKEN_LIMIT;
    const own = project?.aiMonthlyTokenLimit ?? null;
    return {
      monthlyTokenLimit: own ?? (fallback > 0 ? fallback : null),
      source: own !== null ? 'project' : fallback > 0 ? 'default' : 'none',
      usedThisMonth: (used._sum.promptTokens ?? 0) + (used._sum.completionTokens ?? 0),
    };
  }

  async setBudget(projectId: string, monthlyTokenLimit: number | null): Promise<AiBudget> {
    await this.prisma.project.update({
      where: { id: projectId },
      data: { aiMonthlyTokenLimit: monthlyTokenLimit },
    });
    return this.budget(projectId);
  }

  private async finish(
    jobId: string,
    projectId: string,
    startedAt: number,
    usage: LlmUsage,
    outcome: { status: 'succeeded'; result: unknown } | { status: 'failed'; error: AiJobError },
  ): Promise<void> {
    this.running = Math.max(0, this.running - 1);
    await this.prisma.aiJob
      .update({
        where: { id: jobId },
        data: {
          status: outcome.status,
          result: outcome.status === 'succeeded' ? toJsonValue(outcome.result) : undefined,
          error: outcome.status === 'failed' ? outcome.error : undefined,
          finishedAt: new Date(),
          durationMs: Date.now() - startedAt,
          model: usage.model,
          llmCalls: usage.calls,
          promptTokens: usage.promptTokens,
          completionTokens: usage.completionTokens,
          llmRetries: usage.retries,
          costUsd: estimateCostUsd(usage.promptTokens, usage.completionTokens),
        },
      })
      .catch((error: unknown) => {
        // A job deleted after a fast failure has nothing left to update.
        this.logger.debug(`AI job ${jobId} could not be updated (${errorSummary(error)})`);
      });
    await this.recordSkillExecutions(jobId, projectId, usage, outcome.status);
  }

  /** Every skill the job loaded becomes an execution with the job's outcome. */
  private async recordSkillExecutions(
    jobId: string,
    projectId: string,
    usage: LlmUsage,
    status: 'succeeded' | 'failed',
  ): Promise<void> {
    if (usage.skillUses.length === 0) return;
    const exists = await this.prisma.aiJob.count({ where: { id: jobId } });
    await this.prisma.skillExecution
      .createMany({
        data: usage.skillUses.map((use) => ({
          ...use,
          status,
          aiJobId: exists > 0 ? jobId : null,
          projectId,
        })),
      })
      .catch((error: unknown) => {
        this.logger.warn(
          `Skill executions for job ${jobId} were not saved (${errorSummary(error)})`,
        );
      });
  }
}

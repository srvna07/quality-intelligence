import { HttpException, HttpStatus, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import {
  AI_JOB_FAST_FAIL_MS,
  AI_JOB_MESSAGES,
  AI_JOB_RETENTION_MS,
  AI_MESSAGES,
  type AiJobKind,
} from '@quality-intelligence/shared/tokens';
import type { AiJob, AiJobError } from '@quality-intelligence/shared/types';
import { errorSummary } from '../common/utils/error-summary.util';

interface StoredJob {
  job: AiJob;
  projectId: string;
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

@Injectable()
export class AiJobsService {
  private readonly logger = new Logger(AiJobsService.name);
  private readonly jobs = new Map<string, StoredJob>();

  async start(projectId: string, kind: AiJobKind, work: () => Promise<unknown>): Promise<AiJob> {
    const stored: StoredJob = {
      projectId,
      job: {
        id: randomUUID(),
        kind,
        status: 'running',
        result: null,
        error: null,
        createdAt: new Date(),
        finishedAt: null,
      },
    };
    this.jobs.set(stored.job.id, stored);

    const settled = work().then(
      (result) => this.finish(stored, { status: 'succeeded', result }),
      (error: unknown) => {
        this.logger.warn(`${kind} job ${stored.job.id} failed: ${errorSummary(error)}`);
        this.finish(stored, { status: 'failed', error: toJobError(error) });
        return error;
      },
    );

    const early = await Promise.race([
      settled,
      new Promise<null>((resolve) => setTimeout(() => resolve(null), AI_JOB_FAST_FAIL_MS)),
    ]);
    if (early instanceof HttpException && stored.job.status === 'failed') {
      this.jobs.delete(stored.job.id);
      throw early;
    }
    return stored.job;
  }

  get(projectId: string, jobId: string): AiJob {
    const stored = this.jobs.get(jobId);
    if (!stored || stored.projectId !== projectId) {
      throw new NotFoundException(AI_JOB_MESSAGES.notFound);
    }
    return stored.job;
  }

  private finish(stored: StoredJob, outcome: Pick<AiJob, 'status'> & Partial<AiJob>) {
    stored.job = { ...stored.job, ...outcome, finishedAt: new Date() };
    setTimeout(() => this.jobs.delete(stored.job.id), AI_JOB_RETENTION_MS).unref();
  }
}

import type { z } from 'zod';
import { AI_JOB_API_ROUTES, AI_JOB_POLL_INTERVAL_MS } from '@quality-intelligence/shared/tokens';
import { aiJobSchema, type AiJob } from '@quality-intelligence/shared/types';
import { messages } from '../config/messages';
import { ApiError, HTTP_STATUS } from './api-client';
import { authFetchJson } from './authorized-fetch';

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function runAiJob<T>(start: Promise<unknown>, resultSchema: z.ZodType<T>): Promise<T> {
  let job: AiJob = aiJobSchema.parse(await start);
  while (job.status === 'running') {
    await wait(AI_JOB_POLL_INTERVAL_MS);
    job = aiJobSchema.parse(await authFetchJson(AI_JOB_API_ROUTES.detail(job.id)));
  }
  if (job.status === 'failed') {
    throw new ApiError(
      job.error?.message ?? messages.errors.unexpected,
      job.error?.status ?? HTTP_STATUS.NETWORK_ERROR,
    );
  }
  return resultSchema.parse(job.result);
}

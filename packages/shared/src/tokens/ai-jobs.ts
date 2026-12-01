import { API_BASE_PATH } from './api';

export const AI_JOBS_CONTROLLER_PATH = 'ai-jobs';
export const AI_JOB_API_ROUTES = {
  detail: (jobId: string) => `${API_BASE_PATH}/${AI_JOBS_CONTROLLER_PATH}/${jobId}`,
} as const;

export const AI_JOB_STATUSES = ['running', 'succeeded', 'failed'] as const;
export type AiJobStatus = (typeof AI_JOB_STATUSES)[number];

export const AI_JOB_KINDS = ['analysis', 'scenarios', 'testCases', 'script', 'healing'] as const;
export type AiJobKind = (typeof AI_JOB_KINDS)[number];

export const AI_JOB_POLL_INTERVAL_MS = 1500;
export const AI_JOB_FAST_FAIL_MS = 1000;
export const AI_JOB_RETENTION_MS = 600_000;

export const AI_JOB_MESSAGES = {
  notFound: 'AI job not found. It may have expired; start the generation again.',
} as const;

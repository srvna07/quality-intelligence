import { API_BASE_PATH } from './api';

export const AI_JOBS_CONTROLLER_PATH = 'ai-jobs';
export const AI_JOB_API_ROUTES = {
  list: `${API_BASE_PATH}/${AI_JOBS_CONTROLLER_PATH}`,
  detail: (jobId: string) => `${API_BASE_PATH}/${AI_JOBS_CONTROLLER_PATH}/${jobId}`,
  budget: `${API_BASE_PATH}/${AI_JOBS_CONTROLLER_PATH}/budget`,
} as const;

export const AI_CONTROLLER_PATH = 'ai';
export const AI_API_ROUTES = {
  status: `${API_BASE_PATH}/${AI_CONTROLLER_PATH}/status`,
} as const;

export const AI_JOB_STATUSES = ['running', 'succeeded', 'failed'] as const;
export type AiJobStatus = (typeof AI_JOB_STATUSES)[number];

export const AI_JOB_KINDS = [
  'analysis',
  'scenarios',
  'testCases',
  'script',
  'healing',
  'coverage',
  'review',
  'investigation',
  'insights',
  'assessment',
] as const;
export type AiJobKind = (typeof AI_JOB_KINDS)[number];

export const AI_JOB_KIND_LABELS: Record<AiJobKind, string> = {
  analysis: 'Requirement analysis',
  scenarios: 'Scenario generation',
  testCases: 'Test case generation',
  script: 'Script generation',
  healing: 'Script healing',
  coverage: 'Coverage analysis',
  review: 'Test case review',
  investigation: 'Failure investigation',
  insights: 'Quality insights',
  assessment: 'Work item assessment',
};

export const AI_JOB_PAGE_SIZE = 25;

export const AI_JOB_POLL_INTERVAL_MS = 1500;
export const AI_JOB_FAST_FAIL_MS = 1000;
export const AI_JOB_RETENTION_MS = 600_000;

export const AI_JOB_MESSAGES = {
  notFound: 'AI job not found. It may have expired; start the generation again.',
  interrupted: 'The server restarted while this AI job was running. Start it again.',
  queueFull: 'Too many AI jobs are running. Try again in a minute.',
  budgetExceeded: (limit: number) =>
    `This project has used its AI budget of ${limit.toLocaleString('en-US')} tokens for this month. An admin or QA lead can raise it on the AI Activity page.`,
} as const;

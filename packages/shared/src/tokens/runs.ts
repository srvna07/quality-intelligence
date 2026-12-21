import type { PastelKey } from '../theme/palette';
import { API_BASE_PATH } from './api';

export const TEST_RUNS_CONTROLLER_PATH = 'test-runs';
export const TEST_RUN_ENDPOINTS = {
  stop: 'stop',
  artifacts: 'artifacts',
} as const;

const RUNS_API_PATH = `${API_BASE_PATH}/${TEST_RUNS_CONTROLLER_PATH}`;

export const TEST_RUN_API_ROUTES = {
  list: RUNS_API_PATH,
  detail: (runId: string) => `${RUNS_API_PATH}/${runId}`,
  stop: (runId: string) => `${RUNS_API_PATH}/${runId}/${TEST_RUN_ENDPOINTS.stop}`,
  artifact: (runId: string, name: string) =>
    `${RUNS_API_PATH}/${runId}/${TEST_RUN_ENDPOINTS.artifacts}/${encodeURIComponent(name)}`,
} as const;

export const LIVE_RUNS_SOCKET_PATH = `${API_BASE_PATH}/live`;
export const LIVE_SOCKET_TOKEN_PARAM = 'token';
export const LIVE_SOCKET_RUN_PARAM = 'runId';

export const testRunDetailRoute = (runId: string) => `/test-runner/${runId}`;

export const RUN_STATUSES = ['queued', 'running', 'passed', 'failed', 'stopped', 'error'] as const;
export type RunStatus = (typeof RUN_STATUSES)[number];
export const ACTIVE_RUN_STATUSES: readonly RunStatus[] = ['queued', 'running'];

export const RUN_STATUS_LABELS: Record<RunStatus, string> = {
  queued: 'Queued',
  running: 'Running',
  passed: 'Passed',
  failed: 'Failed',
  stopped: 'Stopped',
  error: 'Error',
};

export const RUN_STATUS_ACCENTS: Record<RunStatus, PastelKey> = {
  queued: 'lemon',
  running: 'sky',
  passed: 'mint',
  failed: 'rose',
  stopped: 'peach',
  error: 'rose',
};

export const ARTIFACT_KINDS = ['trace', 'video', 'screenshot', 'report', 'log'] as const;
export type ArtifactKind = (typeof ARTIFACT_KINDS)[number];

export const ARTIFACT_LABELS: Record<ArtifactKind, string> = {
  trace: 'Trace',
  video: 'Video',
  screenshot: 'Screenshot',
  report: 'Report',
  log: 'Log',
};

export const RUN_EVENT_TYPES = ['status', 'log', 'frame', 'step', 'artifact', 'done'] as const;
export type RunEventType = (typeof RUN_EVENT_TYPES)[number];

export const RUN_HISTORY_PAGE_SIZE = 20;

export const RUN_SORT_FIELDS = ['createdAt', 'durationMs'] as const;
export type RunSortField = (typeof RUN_SORT_FIELDS)[number];

export const SORT_ORDERS = ['asc', 'desc'] as const;
export type SortOrder = (typeof SORT_ORDERS)[number];
export const RUN_LOG_MAX_LENGTH = 500000;

export const RUN_MESSAGES = {
  notFound: 'Test run not found',
  notActive: 'This run has already finished.',
  scriptHasNoVersion: 'This script has no version to run.',
  artifactNotFound: 'Artifact not found',
  runnerUnavailable: 'The test runner could not start. Check RUNNER_PYTHON and the runner setup.',
  timedOut: 'The run took too long and was stopped.',
  stoppedByUser: 'Stopped by a user.',
  socketUnauthorized: 'Live view needs a valid session.',
} as const;

/** Longest step error kept; the full traceback stays in the run's failure. */
export const RUN_STEP_ERROR_MAX_CHARS = 500;

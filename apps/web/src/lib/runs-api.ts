import { TEST_RUN_API_ROUTES } from '@quality-intelligence/shared/tokens';
import {
  testRunDetailSchema,
  testRunPageSchema,
  testRunSchema,
} from '@quality-intelligence/shared/types';
import type {
  RunListQuery,
  TestRun,
  TestRunDetail,
  TestRunPage,
} from '@quality-intelligence/shared/types';
import { fetchBlob, jsonRequest } from './api-client';
import { authFetch, authFetchJson } from './authorized-fetch';

export const runsQueryKey = (projectId: string | null, query: RunListQuery = {}) =>
  ['runs', projectId, query] as const;
export const runQueryKey = (runId: string) => ['runs', 'detail', runId] as const;

export async function startRun(scriptId: string): Promise<TestRun> {
  return testRunSchema.parse(
    await authFetchJson(TEST_RUN_API_ROUTES.list, jsonRequest('POST', { scriptId })),
  );
}

export async function listRuns(query: RunListQuery): Promise<TestRunPage> {
  const params = new URLSearchParams(
    Object.entries(query)
      .filter((entry) => entry[1] !== undefined && entry[1] !== '')
      .map(([key, value]) => [key, String(value)]),
  ).toString();
  return testRunPageSchema.parse(
    await authFetchJson(`${TEST_RUN_API_ROUTES.list}${params ? `?${params}` : ''}`),
  );
}

export async function getRun(runId: string): Promise<TestRunDetail> {
  return testRunDetailSchema.parse(await authFetchJson(TEST_RUN_API_ROUTES.detail(runId)));
}

export async function stopRun(runId: string): Promise<TestRun> {
  return testRunSchema.parse(
    await authFetchJson(TEST_RUN_API_ROUTES.stop(runId), { method: 'POST' }),
  );
}

export function fetchArtifact(runId: string, name: string): Promise<Blob> {
  return authFetch(TEST_RUN_API_ROUTES.artifact(runId, name), {}, fetchBlob);
}

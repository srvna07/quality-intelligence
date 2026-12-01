import { TEST_SCRIPT_API_ROUTES } from '@quality-intelligence/shared/tokens';
import {
  healingProposalListSchema,
  healingProposalSchema,
  testScriptDetailSchema,
  testScriptListSchema,
  testScriptVersionListSchema,
} from '@quality-intelligence/shared/types';
import type {
  HealingProposal,
  ScriptVersionInput,
  TestScriptDetail,
  TestScriptSummary,
  TestScriptVersion,
} from '@quality-intelligence/shared/types';
import { jsonRequest } from './api-client';
import { runAiJob } from './ai-jobs-api';
import { authFetchJson } from './authorized-fetch';

export const scriptsQueryKey = (projectId: string | null) => ['scripts', projectId] as const;
export const scriptQueryKey = (scriptId: string) => ['scripts', 'detail', scriptId] as const;
export const scriptVersionsQueryKey = (scriptId: string) =>
  ['scripts', 'versions', scriptId] as const;
export const proposalsQueryKey = (scriptId: string) => ['scripts', 'proposals', scriptId] as const;

const postAction = { method: 'POST' } as const;

export async function listScripts(): Promise<TestScriptSummary[]> {
  return testScriptListSchema.parse(await authFetchJson(TEST_SCRIPT_API_ROUTES.list));
}

export async function generateScript(testCaseId: string): Promise<TestScriptDetail> {
  return runAiJob(
    authFetchJson(TEST_SCRIPT_API_ROUTES.generate, jsonRequest('POST', { testCaseId })),
    testScriptDetailSchema,
  );
}

export async function getScript(scriptId: string): Promise<TestScriptDetail> {
  return testScriptDetailSchema.parse(await authFetchJson(TEST_SCRIPT_API_ROUTES.detail(scriptId)));
}

export async function listScriptVersions(scriptId: string): Promise<TestScriptVersion[]> {
  return testScriptVersionListSchema.parse(
    await authFetchJson(TEST_SCRIPT_API_ROUTES.versions(scriptId)),
  );
}

export async function saveScriptVersion(
  scriptId: string,
  data: ScriptVersionInput,
): Promise<TestScriptDetail> {
  return testScriptDetailSchema.parse(
    await authFetchJson(TEST_SCRIPT_API_ROUTES.versions(scriptId), jsonRequest('POST', data)),
  );
}

export async function healScript(scriptId: string, runId: string): Promise<HealingProposal> {
  return runAiJob(
    authFetchJson(TEST_SCRIPT_API_ROUTES.heal(scriptId), jsonRequest('POST', { runId })),
    healingProposalSchema,
  );
}

export async function listProposals(scriptId: string): Promise<HealingProposal[]> {
  return healingProposalListSchema.parse(
    await authFetchJson(TEST_SCRIPT_API_ROUTES.proposals(scriptId)),
  );
}

export async function approveProposal(
  scriptId: string,
  proposalId: string,
): Promise<TestScriptDetail> {
  return testScriptDetailSchema.parse(
    await authFetchJson(TEST_SCRIPT_API_ROUTES.approveProposal(scriptId, proposalId), postAction),
  );
}

export async function rejectProposal(
  scriptId: string,
  proposalId: string,
): Promise<HealingProposal> {
  return healingProposalSchema.parse(
    await authFetchJson(TEST_SCRIPT_API_ROUTES.rejectProposal(scriptId, proposalId), postAction),
  );
}

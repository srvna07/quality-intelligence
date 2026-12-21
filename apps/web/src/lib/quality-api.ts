import { z } from 'zod';
import {
  ACCOUNT_API_ROUTES,
  AI_API_ROUTES,
  AI_JOB_API_ROUTES,
  DEFECT_API_ROUTES,
  FAILURE_ANALYSIS_API_ROUTES,
  INTEGRATION_API_ROUTES,
  QUALITY_API_ROUTES,
  USER_API_ROUTES,
  type AiJobKind,
  type DefectStatus,
} from '@quality-intelligence/shared/tokens';
import {
  aiBudgetSchema,
  approvalQueueSchema,
  releaseReadinessSchema,
  aiJobPageSchema,
  aiStatusSchema,
  apiTokenSchema,
  connectionTestResultSchema,
  coverageReportSchema,
  createdApiTokenSchema,
  defectSchema,
  duplicateReportSchema,
  failureAnalysisSchema,
  integrationSchema,
  latestAssessmentResponseSchema,
  latestCoverageResponseSchema,
  latestInvestigationResponseSchema,
  latestReviewResponseSchema,
  managedUserSchema,
  qualityInsightsSchema,
  remoteContainerSchema,
  syncResultSchema,
  testCaseReviewSchema,
  testScenarioSchema,
  traceabilityMatrixSchema,
  workItemAssessmentSchema,
  type ChangePasswordInput,
  type ContainersInput,
  type CreateApiTokenInput,
  type CreateIntegrationInput,
  type CreateUserInput,
  type DefectInput,
  type SyncInput,
  type TestDraftInput,
  type UpdateIntegrationInput,
  type UpdateUserInput,
} from '@quality-intelligence/shared/types';
import { deleteRequest, jsonRequest } from './api-client';
import { runAiJob } from './ai-jobs-api';
import { authFetchJson } from './authorized-fetch';

export const qualityKeys = {
  traceability: (projectId: string | null) => ['traceability', projectId],
  coverage: (requirementId: string) => ['coverage', requirementId],
  assessment: (requirementId: string) => ['assessment', requirementId],
  review: (testCaseId: string) => ['review', testCaseId],
  insights: (projectId: string | null) => ['insights', projectId],
  investigation: (runId: string) => ['investigation', runId],
  defects: (projectId: string | null) => ['defects', projectId],
  integrations: (projectId: string | null) => ['integrations', projectId],
  aiJobs: (projectId: string | null) => ['ai-jobs', projectId],
  aiStatus: ['ai-status'],
  users: ['users'],
  tokens: ['api-tokens'],
  budget: (projectId: string | null) => ['ai-budget', projectId],
  readiness: (projectId: string | null) => ['release-readiness', projectId],
  approvals: (projectId: string | null) => ['approvals', projectId],
};

const post = (url: string, body: unknown = {}) => authFetchJson(url, jsonRequest('POST', body));

// ---------------------------------------------------------------- quality

export const getTraceability = async () =>
  traceabilityMatrixSchema.parse(await authFetchJson(QUALITY_API_ROUTES.traceability));

export const getLatestCoverage = async (requirementId: string) =>
  latestCoverageResponseSchema.parse(
    await authFetchJson(QUALITY_API_ROUTES.coverage(requirementId)),
  ).report;

export const analyzeCoverage = (requirementId: string) =>
  runAiJob(post(QUALITY_API_ROUTES.coverage(requirementId)), coverageReportSchema);

export const applyCoverageGap = async (requirementId: string, reportId: string, gapIndex: number) =>
  testScenarioSchema.parse(
    await post(QUALITY_API_ROUTES.applyGap(requirementId), { reportId, gapIndex }),
  );

export const getLatestReview = async (testCaseId: string) =>
  latestReviewResponseSchema.parse(await authFetchJson(QUALITY_API_ROUTES.review(testCaseId)))
    .review;

export const reviewTestCase = (testCaseId: string) =>
  runAiJob(post(QUALITY_API_ROUTES.review(testCaseId)), testCaseReviewSchema);

export const getInsights = async () =>
  qualityInsightsSchema.parse(await authFetchJson(QUALITY_API_ROUTES.insights));

export const summarizeInsights = () =>
  runAiJob(post(QUALITY_API_ROUTES.insightsSummary), qualityInsightsSchema);

export const getLatestAssessment = async (requirementId: string) =>
  latestAssessmentResponseSchema.parse(
    await authFetchJson(INTEGRATION_API_ROUTES.assess(requirementId)),
  ).assessment;

export const assessWorkItem = (requirementId: string) =>
  runAiJob(post(INTEGRATION_API_ROUTES.assess(requirementId)), workItemAssessmentSchema);

// ---------------------------------------------------------------- investigation and defects

export const getLatestInvestigation = async (runId: string) =>
  latestInvestigationResponseSchema.parse(
    await authFetchJson(FAILURE_ANALYSIS_API_ROUTES.forRun(runId)),
  ).analysis;

export const investigateRun = (runId: string, allowHealing: boolean) =>
  runAiJob(
    post(FAILURE_ANALYSIS_API_ROUTES.forRun(runId), { allowHealing }),
    failureAnalysisSchema,
  );

export const listDefects = async (status?: DefectStatus) => {
  const query = status ? `?${new URLSearchParams({ status })}` : '';
  return z.array(defectSchema).parse(await authFetchJson(`${DEFECT_API_ROUTES.list}${query}`));
};

export const createDefect = async (input: DefectInput) =>
  defectSchema.parse(await post(DEFECT_API_ROUTES.list, input));

export const setDefectStatus = async (defectId: string, status: DefectStatus) =>
  defectSchema.parse(await post(DEFECT_API_ROUTES.status(defectId), { status }));

export const findDuplicates = async (defectId: string, integrationId?: string) =>
  duplicateReportSchema.parse(
    await post(INTEGRATION_API_ROUTES.duplicates(defectId), { integrationId }),
  );

export const raiseDefect = async (defectId: string, integrationId?: string) =>
  defectSchema.parse(await post(INTEGRATION_API_ROUTES.raise(defectId), { integrationId }));

export const linkDefect = async (defectId: string, integrationId: string, externalNumber: number) =>
  defectSchema.parse(
    await post(INTEGRATION_API_ROUTES.link(defectId), { integrationId, externalNumber }),
  );

// ---------------------------------------------------------------- integrations

export const listIntegrations = async () =>
  z.array(integrationSchema).parse(await authFetchJson(INTEGRATION_API_ROUTES.list));

export const createIntegration = async (input: CreateIntegrationInput) =>
  integrationSchema.parse(await post(INTEGRATION_API_ROUTES.list, input));

export const updateIntegration = async (id: string, input: UpdateIntegrationInput) =>
  integrationSchema.parse(
    await authFetchJson(INTEGRATION_API_ROUTES.detail(id), jsonRequest('PATCH', input)),
  );

export const testIntegrationDraft = async (input: TestDraftInput) =>
  connectionTestResultSchema.parse(await post(INTEGRATION_API_ROUTES.testDraft, input));

export const testIntegration = async (id: string) =>
  connectionTestResultSchema.parse(await post(INTEGRATION_API_ROUTES.test(id)));

export const listContainers = async (input: ContainersInput) =>
  z.array(remoteContainerSchema).parse(await post(INTEGRATION_API_ROUTES.containers, input));

export const syncIntegration = async (id: string, input: SyncInput) =>
  syncResultSchema.parse(await post(INTEGRATION_API_ROUTES.sync(id), input));

export const disconnectIntegration = async (id: string) =>
  integrationSchema.parse(await post(INTEGRATION_API_ROUTES.disconnect(id)));

export const reconnectIntegration = async (id: string, token: string) =>
  integrationSchema.parse(await post(INTEGRATION_API_ROUTES.reconnect(id), { token }));

export const deleteIntegration = (id: string) =>
  authFetchJson(INTEGRATION_API_ROUTES.detail(id), deleteRequest);

// ---------------------------------------------------------------- AI activity and status

export const getAiStatus = async () =>
  aiStatusSchema.parse(await authFetchJson(AI_API_ROUTES.status));

export const listAiJobs = async (page: number, kind?: AiJobKind) => {
  const params = new URLSearchParams({ page: String(page) });
  if (kind) params.set('kind', kind);
  return aiJobPageSchema.parse(await authFetchJson(`${AI_JOB_API_ROUTES.list}?${params}`));
};

// ---------------------------------------------------------------- users and account

export const listUsers = async () =>
  z.array(managedUserSchema).parse(await authFetchJson(USER_API_ROUTES.list));

export const createUser = async (input: CreateUserInput) =>
  managedUserSchema.parse(await post(USER_API_ROUTES.list, input));

export const updateUser = async (id: string, input: UpdateUserInput) =>
  managedUserSchema.parse(
    await authFetchJson(USER_API_ROUTES.detail(id), jsonRequest('PATCH', input)),
  );

export const setUserActive = async (id: string, active: boolean) =>
  managedUserSchema.parse(
    await post(active ? USER_API_ROUTES.reactivate(id) : USER_API_ROUTES.deactivate(id)),
  );

export const resetUserPassword = async (id: string, password: string) =>
  managedUserSchema.parse(await post(USER_API_ROUTES.resetPassword(id), { password }));

export const changePassword = (input: ChangePasswordInput) =>
  authFetchJson(ACCOUNT_API_ROUTES.password, jsonRequest('POST', input));

export const listApiTokens = async () =>
  z.array(apiTokenSchema).parse(await authFetchJson(ACCOUNT_API_ROUTES.tokens));

export const createApiToken = async (input: CreateApiTokenInput) =>
  createdApiTokenSchema.parse(await post(ACCOUNT_API_ROUTES.tokens, input));

export const revokeApiToken = (id: string) =>
  authFetchJson(ACCOUNT_API_ROUTES.token(id), deleteRequest);

// ---------------------------------------------------------------- governance and release

export const getAiBudget = async () =>
  aiBudgetSchema.parse(await authFetchJson(AI_JOB_API_ROUTES.budget));

export const setAiBudget = async (monthlyTokenLimit: number | null) =>
  aiBudgetSchema.parse(
    await authFetchJson(AI_JOB_API_ROUTES.budget, jsonRequest('PUT', { monthlyTokenLimit })),
  );

export const getReleaseReadiness = async () =>
  releaseReadinessSchema.parse(await authFetchJson(QUALITY_API_ROUTES.releaseReadiness));

export const getApprovals = async () =>
  approvalQueueSchema.parse(await authFetchJson(QUALITY_API_ROUTES.approvals));

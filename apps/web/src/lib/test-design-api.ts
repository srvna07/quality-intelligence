import { TEST_DESIGN_API_ROUTES, type ReviewStatus } from '@quality-intelligence/shared/tokens';
import {
  latestAnalysisResponseSchema,
  requirementAnalysisSchema,
  testCaseListSchema,
  testCaseSchema,
  testScenarioListSchema,
  testScenarioSchema,
} from '@quality-intelligence/shared/types';
import type {
  RequirementAnalysis,
  ScenarioListQuery,
  TestCase,
  TestCaseInput,
  TestCaseListQuery,
  TestScenario,
  TestScenarioInput,
} from '@quality-intelligence/shared/types';
import { jsonRequest } from './api-client';
import { runAiJob } from './ai-jobs-api';
import { authFetchJson } from './authorized-fetch';

export const analysisQueryKey = (requirementId: string) => ['analysis', requirementId] as const;
export const scenariosQueryKey = (projectId: string | null, query: ScenarioListQuery = {}) =>
  ['scenarios', projectId, query] as const;
export const testCasesQueryKey = (projectId: string | null, query: TestCaseListQuery = {}) =>
  ['test-cases', projectId, query] as const;

const toQueryString = (query: Record<string, string | undefined>) => {
  const params = new URLSearchParams(
    Object.entries(query).filter((entry): entry is [string, string] => Boolean(entry[1])),
  );
  const text = params.toString();
  return text ? `?${text}` : '';
};

export async function getLatestAnalysis(
  requirementId: string,
): Promise<RequirementAnalysis | null> {
  const body = await authFetchJson(TEST_DESIGN_API_ROUTES.analysis(requirementId));
  return latestAnalysisResponseSchema.parse(body).analysis;
}

export async function runAnalysis(requirementId: string): Promise<RequirementAnalysis> {
  return runAiJob(
    authFetchJson(TEST_DESIGN_API_ROUTES.analysis(requirementId), { method: 'POST' }),
    requirementAnalysisSchema,
  );
}

export async function generateScenarios(
  requirementId: string,
  refreshAnalysis: boolean,
): Promise<TestScenario[]> {
  return runAiJob(
    authFetchJson(
      TEST_DESIGN_API_ROUTES.generateScenarios(requirementId),
      jsonRequest('POST', { refreshAnalysis }),
    ),
    testScenarioListSchema,
  );
}

export async function listScenarios(query: ScenarioListQuery): Promise<TestScenario[]> {
  return testScenarioListSchema.parse(
    await authFetchJson(`${TEST_DESIGN_API_ROUTES.scenarios}${toQueryString(query)}`),
  );
}

export async function updateScenario(
  scenarioId: string,
  data: Partial<TestScenarioInput>,
): Promise<TestScenario> {
  return testScenarioSchema.parse(
    await authFetchJson(TEST_DESIGN_API_ROUTES.scenario(scenarioId), jsonRequest('PATCH', data)),
  );
}

export async function setScenarioStatus(
  scenarioId: string,
  status: ReviewStatus,
): Promise<TestScenario> {
  return testScenarioSchema.parse(
    await authFetchJson(
      TEST_DESIGN_API_ROUTES.scenarioStatus(scenarioId),
      jsonRequest('POST', { status }),
    ),
  );
}

export async function generateTestCases(scenarioId: string): Promise<TestCase[]> {
  return runAiJob(
    authFetchJson(TEST_DESIGN_API_ROUTES.generateTestCases(scenarioId), { method: 'POST' }),
    testCaseListSchema,
  );
}

export async function listTestCases(query: TestCaseListQuery): Promise<TestCase[]> {
  return testCaseListSchema.parse(
    await authFetchJson(`${TEST_DESIGN_API_ROUTES.testCases}${toQueryString(query)}`),
  );
}

export async function updateTestCase(
  testCaseId: string,
  data: Partial<TestCaseInput>,
): Promise<TestCase> {
  return testCaseSchema.parse(
    await authFetchJson(TEST_DESIGN_API_ROUTES.testCase(testCaseId), jsonRequest('PATCH', data)),
  );
}

export async function setTestCaseStatus(
  testCaseId: string,
  status: ReviewStatus,
): Promise<TestCase> {
  return testCaseSchema.parse(
    await authFetchJson(
      TEST_DESIGN_API_ROUTES.testCaseStatus(testCaseId),
      jsonRequest('POST', { status }),
    ),
  );
}

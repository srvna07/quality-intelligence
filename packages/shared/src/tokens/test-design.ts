import type { PastelKey } from '../theme/palette';
import { API_BASE_PATH } from './api';
import { REQUIREMENTS_CONTROLLER_PATH } from './requirements';

export const TEST_SCENARIOS_CONTROLLER_PATH = 'test-scenarios';
export const TEST_CASES_CONTROLLER_PATH = 'test-cases';
export const TEST_DESIGN_ENDPOINTS = {
  analysis: 'analysis',
  generateScenarios: 'scenarios/generate',
  generateTestCases: 'test-cases/generate',
  status: 'status',
} as const;

const REQUIREMENTS_API_PATH = `${API_BASE_PATH}/${REQUIREMENTS_CONTROLLER_PATH}`;
const SCENARIOS_API_PATH = `${API_BASE_PATH}/${TEST_SCENARIOS_CONTROLLER_PATH}`;
const TEST_CASES_API_PATH = `${API_BASE_PATH}/${TEST_CASES_CONTROLLER_PATH}`;

export const TEST_DESIGN_API_ROUTES = {
  analysis: (requirementId: string) =>
    `${REQUIREMENTS_API_PATH}/${requirementId}/${TEST_DESIGN_ENDPOINTS.analysis}`,
  generateScenarios: (requirementId: string) =>
    `${REQUIREMENTS_API_PATH}/${requirementId}/${TEST_DESIGN_ENDPOINTS.generateScenarios}`,
  scenarios: SCENARIOS_API_PATH,
  scenario: (scenarioId: string) => `${SCENARIOS_API_PATH}/${scenarioId}`,
  scenarioStatus: (scenarioId: string) =>
    `${SCENARIOS_API_PATH}/${scenarioId}/${TEST_DESIGN_ENDPOINTS.status}`,
  generateTestCases: (scenarioId: string) =>
    `${SCENARIOS_API_PATH}/${scenarioId}/${TEST_DESIGN_ENDPOINTS.generateTestCases}`,
  testCases: TEST_CASES_API_PATH,
  testCase: (testCaseId: string) => `${TEST_CASES_API_PATH}/${testCaseId}`,
  testCaseStatus: (testCaseId: string) =>
    `${TEST_CASES_API_PATH}/${testCaseId}/${TEST_DESIGN_ENDPOINTS.status}`,
} as const;

export const REVIEW_STATUSES = ['draft', 'approved', 'rejected'] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export const REVIEW_STATUS_LABELS: Record<ReviewStatus, string> = {
  draft: 'Needs review',
  approved: 'Approved',
  rejected: 'Rejected',
};

export const REVIEW_STATUS_ACCENTS: Record<ReviewStatus, PastelKey> = {
  draft: 'lemon',
  approved: 'mint',
  rejected: 'rose',
};

export const CONTENT_ORIGINS = ['ai', 'manual'] as const;
export type ContentOrigin = (typeof CONTENT_ORIGINS)[number];

export const AI_GENERATED_LABEL = 'AI generated';

export const SCENARIO_TYPES = [
  'positive',
  'negative',
  'edge',
  'security',
  'accessibility',
  'usability',
] as const;
export type ScenarioType = (typeof SCENARIO_TYPES)[number];

export const SCENARIO_TYPE_LABELS: Record<ScenarioType, string> = {
  positive: 'Positive',
  negative: 'Negative',
  edge: 'Edge case',
  security: 'Security',
  accessibility: 'Accessibility',
  usability: 'Usability',
};

export const HEALING_CONFIDENCE = ['low', 'medium', 'high'] as const;
export type HealingConfidence = (typeof HEALING_CONFIDENCE)[number];

export const AI_MESSAGES = {
  notConfigured:
    'AI is not configured. Set LLM_BASE_URL in the API environment and start the LiteLLM gateway.',
  failed: 'The AI could not produce a valid result after several tries. Try again.',
  unavailable: 'The AI service is unavailable right now. Try again shortly.',
  rejected:
    'The AI gateway rejected the request. Check LLM_API_KEY and LLM_MODEL in the API environment, and GEMINI_API_KEY in the gateway environment.',
  skillSchemaMismatch: (skill: string, expected: string) =>
    `The ${skill} skill must declare outputSchema: ${expected}`,
  busy: 'A generation is already running for this item. Wait for it to finish.',
  scenarioNotApproved: 'Approve the scenario before generating test cases.',
  scenarioNotFound: 'Test scenario not found',
  testCaseNotFound: 'Test case not found',
} as const;

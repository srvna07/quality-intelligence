import { API_BASE_PATH } from './api';

export const SKILLS_ROUTE = '/skills';
export const skillDetailRoute = (skillId: string) => `${SKILLS_ROUTE}/${skillId}`;

export const SKILLS_CONTROLLER_PATH = 'skills';
export const SKILL_ENDPOINTS = {
  versions: 'versions',
  activate: 'activate',
  deactivate: 'deactivate',
  rollback: 'rollback',
} as const;

const SKILLS_API_PATH = `${API_BASE_PATH}/${SKILLS_CONTROLLER_PATH}`;

export const SKILL_API_ROUTES = {
  list: SKILLS_API_PATH,
  detail: (skillId: string) => `${SKILLS_API_PATH}/${skillId}`,
  versions: (skillId: string) => `${SKILLS_API_PATH}/${skillId}/${SKILL_ENDPOINTS.versions}`,
  activate: (skillId: string) => `${SKILLS_API_PATH}/${skillId}/${SKILL_ENDPOINTS.activate}`,
  deactivate: (skillId: string) => `${SKILLS_API_PATH}/${skillId}/${SKILL_ENDPOINTS.deactivate}`,
  rollback: (skillId: string) => `${SKILLS_API_PATH}/${skillId}/${SKILL_ENDPOINTS.rollback}`,
} as const;

export const SKILL_SLUGS = {
  requirementAnalysis: 'requirement-analysis',
  testScenarioDesign: 'test-scenario-design',
  testCaseGeneration: 'test-case-generation',
  playwrightPythonScript: 'playwright-python-script',
  testHealing: 'test-healing',
  coverageAnalysis: 'coverage-analysis',
  testCaseReview: 'test-case-review',
  failureTriage: 'failure-triage',
  defectReport: 'defect-report',
  qualityInsights: 'quality-insights',
  workItemAssessment: 'work-item-assessment',
  duplicateDetection: 'duplicate-detection',
  qaStandards: 'qa-standards',
} as const;
export type SkillSlug = (typeof SKILL_SLUGS)[keyof typeof SKILL_SLUGS];

export const SKILL_FILE_NAME = 'SKILL.md';
export const SHARED_SKILLS_FOLDER = 'shared';
export const QA_STANDARDS_FILE_NAME = 'qa-standards.md';

export const SKILL_KINDS = ['skill', 'standard'] as const;
export type SkillKind = (typeof SKILL_KINDS)[number];

export const SKILL_KIND_LABELS: Record<SkillKind, string> = {
  skill: 'Skill',
  standard: 'Shared standard',
};

export const AI_OUTPUT_SCHEMA_NAMES = [
  'requirementAnalysis',
  'testScenarios',
  'testCases',
  'playwrightScript',
  'testHealing',
  'coverageAnalysis',
  'testCaseReview',
  'failureTriage',
  'defectReport',
  'qualityInsights',
  'workItemAssessment',
  'duplicateDetection',
] as const;
export type AiOutputSchemaName = (typeof AI_OUTPUT_SCHEMA_NAMES)[number];

export const SKILL_CONTENT_MAX_LENGTH = 100000;
export const SKILL_CHANGE_NOTE_MAX_LENGTH = 500;

export const SKILL_MESSAGES = {
  notFound: 'Skill not found',
  versionNotFound: 'Skill version not found',
  contentRequired: 'Skill content is required',
  contentTooLong: `Skill content must be at most ${SKILL_CONTENT_MAX_LENGTH} characters`,
  changeNoteTooLong: `Change note must be at most ${SKILL_CHANGE_NOTE_MAX_LENGTH} characters`,
  frontmatterMissing: 'Start the file with a --- frontmatter block',
  frontmatterInvalid: 'Frontmatter needs name and description, and outputSchema must be one of: ',
  inactive: (name: string) => `The ${name} skill is inactive. Activate it on the Skills page.`,
} as const;

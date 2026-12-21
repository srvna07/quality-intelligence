import { API_BASE_PATH } from './api';

export const SKILLS_ROUTE = '/skills';
export const skillDetailRoute = (skillId: string) => `${SKILLS_ROUTE}/${skillId}`;

export const SKILLS_CONTROLLER_PATH = 'skills';
export const SKILL_ENDPOINTS = {
  versions: 'versions',
  activate: 'activate',
  deactivate: 'deactivate',
  rollback: 'rollback',
  approve: 'approve',
  reject: 'reject',
  export: 'export',
  import: 'import',
  dashboard: 'dashboard',
  route: 'route',
  evaluation: 'evaluation',
  tools: 'tools',
  quality: 'quality',
  usage: 'usage',
} as const;

const SKILLS_API_PATH = `${API_BASE_PATH}/${SKILLS_CONTROLLER_PATH}`;

export const SKILL_API_ROUTES = {
  list: SKILLS_API_PATH,
  detail: (skillId: string) => `${SKILLS_API_PATH}/${skillId}`,
  versions: (skillId: string) => `${SKILLS_API_PATH}/${skillId}/${SKILL_ENDPOINTS.versions}`,
  activate: (skillId: string) => `${SKILLS_API_PATH}/${skillId}/${SKILL_ENDPOINTS.activate}`,
  deactivate: (skillId: string) => `${SKILLS_API_PATH}/${skillId}/${SKILL_ENDPOINTS.deactivate}`,
  rollback: (skillId: string) => `${SKILLS_API_PATH}/${skillId}/${SKILL_ENDPOINTS.rollback}`,
  approve: (skillId: string, versionId: string) =>
    `${SKILLS_API_PATH}/${skillId}/${SKILL_ENDPOINTS.versions}/${versionId}/${SKILL_ENDPOINTS.approve}`,
  reject: (skillId: string, versionId: string) =>
    `${SKILLS_API_PATH}/${skillId}/${SKILL_ENDPOINTS.versions}/${versionId}/${SKILL_ENDPOINTS.reject}`,
  export: (skillId: string) => `${SKILLS_API_PATH}/${skillId}/${SKILL_ENDPOINTS.export}`,
  quality: (skillId: string) => `${SKILLS_API_PATH}/${skillId}/${SKILL_ENDPOINTS.quality}`,
  usage: (skillId: string) => `${SKILLS_API_PATH}/${skillId}/${SKILL_ENDPOINTS.usage}`,
  create: SKILLS_API_PATH,
  import: `${SKILLS_API_PATH}/${SKILL_ENDPOINTS.import}`,
  exportAll: `${SKILLS_API_PATH}/${SKILL_ENDPOINTS.export}`,
  dashboard: `${SKILLS_API_PATH}/${SKILL_ENDPOINTS.dashboard}`,
  route: `${SKILLS_API_PATH}/${SKILL_ENDPOINTS.route}`,
  evaluation: `${SKILLS_API_PATH}/${SKILL_ENDPOINTS.evaluation}`,
  tools: `${SKILLS_API_PATH}/${SKILL_ENDPOINTS.tools}`,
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

export const SKILL_KINDS = ['skill', 'knowledge', 'standard'] as const;
export type SkillKind = (typeof SKILL_KINDS)[number];

export const SKILL_KIND_LABELS: Record<SkillKind, string> = {
  skill: 'Workflow skill',
  knowledge: 'Knowledge skill',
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
  versionNotPending: 'Only a version waiting for review can be approved or rejected',
  selfApproval: 'Someone other than the author has to review this version',
  blockedContent: (rules: string) =>
    `This skill content was refused because it tries to override platform rules: ${rules}`,
  pendingReview: 'Saved for review. An admin has to approve it before AI steps use it.',
  slugTaken: 'A skill with this name already exists. Choose another name.',
  knowledgeOnly: 'Custom skills are knowledge skills: remove outputSchema from the frontmatter.',
  projectRequired: 'Select a project to create a project skill',
  sharedForbidden: 'You need the skill approval permission to do this',
  platformSkill:
    'Platform skills are shared by every organisation and only platform administrators can change them. Create your own knowledge skill instead.',
} as const;

/** Testing domains the skills library is organised by. */
export const SKILL_DOMAINS = [
  'requirements',
  'test-design',
  'functional',
  'api',
  'ui-automation',
  'performance',
  'security',
  'accessibility',
  'mobile',
  'data',
  'ai-testing',
  'defect-release',
  'standards',
] as const;
export type SkillDomain = (typeof SKILL_DOMAINS)[number];

export const SKILL_DOMAIN_LABELS: Record<SkillDomain, string> = {
  requirements: 'Requirement engineering',
  'test-design': 'Test design',
  functional: 'Functional testing',
  api: 'API and backend',
  'ui-automation': 'UI automation',
  performance: 'Performance',
  security: 'Security',
  accessibility: 'Accessibility and usability',
  mobile: 'Mobile',
  data: 'Data and enterprise systems',
  'ai-testing': 'AI and LLM testing',
  'defect-release': 'Defects and release quality',
  standards: 'Standards',
};

/** Workflow steps that load a workflow skill; knowledge skills say which of them they support. */
export const SKILL_STAGES = [
  SKILL_SLUGS.requirementAnalysis,
  SKILL_SLUGS.workItemAssessment,
  SKILL_SLUGS.duplicateDetection,
  SKILL_SLUGS.testScenarioDesign,
  SKILL_SLUGS.testCaseGeneration,
  SKILL_SLUGS.testCaseReview,
  SKILL_SLUGS.coverageAnalysis,
  SKILL_SLUGS.playwrightPythonScript,
  SKILL_SLUGS.testHealing,
  SKILL_SLUGS.failureTriage,
  SKILL_SLUGS.defectReport,
  SKILL_SLUGS.qualityInsights,
] as const;
export type SkillStage = (typeof SKILL_STAGES)[number];

export const SKILL_STAGE_LABELS: Record<SkillStage, string> = {
  'requirement-analysis': 'Requirement analysis',
  'work-item-assessment': 'Work item assessment',
  'duplicate-detection': 'Duplicate detection',
  'test-scenario-design': 'Test scenario design',
  'test-case-generation': 'Test case generation',
  'test-case-review': 'Test case review',
  'coverage-analysis': 'Coverage analysis',
  'playwright-python-script': 'Script generation',
  'test-healing': 'Test healing',
  'failure-triage': 'Failure triage',
  'defect-report': 'Defect report',
  'quality-insights': 'Quality insights',
};

export const SKILL_AGENTS = [
  'requirements-analyst',
  'test-designer',
  'automation-engineer',
  'failure-investigator',
  'quality-analyst',
] as const;
export type SkillAgent = (typeof SKILL_AGENTS)[number];

/** Each agent owns a set of workflow steps and only sees skills written for those steps. */
export const SKILL_AGENT_STAGES: Record<SkillAgent, readonly SkillStage[]> = {
  'requirements-analyst': ['requirement-analysis', 'work-item-assessment', 'duplicate-detection'],
  'test-designer': [
    'test-scenario-design',
    'test-case-generation',
    'test-case-review',
    'coverage-analysis',
  ],
  'automation-engineer': ['playwright-python-script', 'test-healing'],
  'failure-investigator': ['failure-triage', 'defect-report'],
  'quality-analyst': ['quality-insights'],
};

export const SKILL_AGENT_LABELS: Record<SkillAgent, string> = {
  'requirements-analyst': 'Requirements analyst',
  'test-designer': 'Test designer',
  'automation-engineer': 'Automation engineer',
  'failure-investigator': 'Failure investigator',
  'quality-analyst': 'Quality analyst',
};

export const agentForStage = (stage: SkillStage): SkillAgent =>
  SKILL_AGENTS.find((agent) => SKILL_AGENT_STAGES[agent].includes(stage)) ?? 'quality-analyst';

export const SKILL_SCOPES = ['shared', 'project'] as const;
export type SkillScope = (typeof SKILL_SCOPES)[number];
export const SKILL_SCOPE_LABELS: Record<SkillScope, string> = {
  shared: 'Shared',
  project: 'This project',
};

export const SKILL_VERSION_STATUSES = ['approved', 'pending_review', 'rejected'] as const;
export type SkillVersionStatus = (typeof SKILL_VERSION_STATUSES)[number];
export const SKILL_VERSION_STATUS_LABELS: Record<SkillVersionStatus, string> = {
  approved: 'Approved',
  pending_review: 'Waiting for review',
  rejected: 'Rejected',
};

export const SKILL_EXECUTION_STATUSES = ['loaded', 'succeeded', 'failed'] as const;
export type SkillExecutionStatus = (typeof SKILL_EXECUTION_STATUSES)[number];
export const SKILL_EXECUTION_ROLES = ['primary', 'supporting'] as const;
export type SkillExecutionRole = (typeof SKILL_EXECUTION_ROLES)[number];

/** Tools a skill can depend on. Availability is checked on the server, never assumed. */
export const SKILL_TOOLS = [
  'playwright',
  'pytest',
  'requests',
  'selenium',
  'newman',
  'k6',
  'jmeter',
  'owasp-zap',
  'axe-core',
  'lighthouse',
  'appium',
  'sql',
  'llm-gateway',
] as const;
export type SkillTool = (typeof SKILL_TOOLS)[number];

export const SKILL_TOOL_LABELS: Record<SkillTool, string> = {
  playwright: 'Playwright (browser and API)',
  pytest: 'pytest',
  requests: 'Python Requests',
  selenium: 'Selenium WebDriver',
  newman: 'Postman Newman',
  k6: 'Grafana k6',
  jmeter: 'Apache JMeter',
  'owasp-zap': 'OWASP ZAP',
  'axe-core': 'axe-core',
  lighthouse: 'Lighthouse',
  appium: 'Appium',
  sql: 'SQL client',
  'llm-gateway': 'LLM gateway (LiteLLM)',
};

export const SKILL_TOOL_STATUSES = [
  'available',
  'not_installed',
  'not_configured',
  'not_authorised',
] as const;
export type SkillToolStatus = (typeof SKILL_TOOL_STATUSES)[number];
export const SKILL_TOOL_STATUS_LABELS: Record<SkillToolStatus, string> = {
  available: 'Available',
  not_installed: 'Not installed',
  not_configured: 'Not configured',
  not_authorised: 'Not authorised',
};

/** Sections every knowledge skill is expected to have, in this order. */
export const KNOWLEDGE_SKILL_SECTIONS = [
  'Purpose',
  'When to use',
  'Inputs',
  'Method',
  'Techniques',
  'Standards',
  'Tools',
  'Output',
  'Quality checks',
  'Error handling',
  'Security',
  'Limitations',
  'Example',
  'Anti-patterns',
] as const;

/** Only these sections of a knowledge skill go into a model prompt, to keep prompts small. */
export const SKILL_PROMPT_SECTIONS = ['Method', 'Techniques', 'Quality checks', 'Anti-patterns'];

export const SKILL_ROUTING = {
  maxSupporting: 4,
  minScore: 1.5,
  excerptMaxChars: 2600,
  totalMaxChars: 9000,
  inputMaxChars: 20000,
  previewTextMaxLength: 20000,
} as const;

export const SKILL_QUALITY_THRESHOLDS = { ready: 80, review: 60 } as const;
export const SKILL_SECURITY_SEVERITIES = ['block', 'warn'] as const;
export type SkillSecuritySeverity = (typeof SKILL_SECURITY_SEVERITIES)[number];

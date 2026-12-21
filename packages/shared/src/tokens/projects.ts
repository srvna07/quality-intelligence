import type { PastelKey } from '../theme/palette';
import { API_BASE_PATH } from './api';

export const SELECT_PROJECT_ROUTE = '/projects';

export const PROJECTS_CONTROLLER_PATH = 'projects';
export const ENVIRONMENTS_PATH_SEGMENT = 'environments';

const PROJECTS_API_PATH = `${API_BASE_PATH}/${PROJECTS_CONTROLLER_PATH}`;

export const PROJECT_API_ROUTES = {
  list: PROJECTS_API_PATH,
  detail: (projectId: string) => `${PROJECTS_API_PATH}/${projectId}`,
  environments: (projectId: string) =>
    `${PROJECTS_API_PATH}/${projectId}/${ENVIRONMENTS_PATH_SEGMENT}`,
  environment: (projectId: string, environmentId: string) =>
    `${PROJECTS_API_PATH}/${projectId}/${ENVIRONMENTS_PATH_SEGMENT}/${environmentId}`,
  members: (projectId: string) => `${PROJECTS_API_PATH}/${projectId}/members`,
  memberCandidates: (projectId: string) => `${PROJECTS_API_PATH}/${projectId}/members/candidates`,
  member: (projectId: string, userId: string) =>
    `${PROJECTS_API_PATH}/${projectId}/members/${userId}`,
  roles: (projectId: string) => `${PROJECTS_API_PATH}/${projectId}/roles`,
  access: (projectId: string) => `${PROJECTS_API_PATH}/${projectId}/access`,
} as const;

export const ENVIRONMENT_NAMES = ['dev', 'qa', 'uat', 'prod'] as const;
export type EnvironmentName = (typeof ENVIRONMENT_NAMES)[number];

export const ENVIRONMENT_LABELS: Record<EnvironmentName, string> = {
  dev: 'Development',
  qa: 'QA',
  uat: 'UAT',
  prod: 'Production',
};

export const ENVIRONMENT_ACCENTS: Record<EnvironmentName, PastelKey> = {
  dev: 'sky',
  qa: 'mint',
  uat: 'peach',
  prod: 'rose',
};

export const ENVIRONMENT_SUBDOMAINS: Record<EnvironmentName, string | null> = {
  dev: 'dev',
  qa: 'qa',
  uat: 'uat',
  prod: null,
};

export const ENVIRONMENT_URL_PROTOCOL = 'https://';

export const buildEnvironmentUrl = (env: EnvironmentName, domain: string) => {
  const subdomain = ENVIRONMENT_SUBDOMAINS[env];
  return `${ENVIRONMENT_URL_PROTOCOL}${subdomain ? `${subdomain}.` : ''}${domain}`;
};

export const PROJECT_DOMAIN_MAX_LENGTH = 253;

export const PROJECT_CONTEXT_STORAGE_KEY = 'qi.projectContext';

export const PROJECT_CONTEXT_HEADERS = {
  project: 'x-project-id',
  environment: 'x-environment-id',
} as const;

export const PROJECT_NAME_MAX_LENGTH = 120;
export const PROJECT_SLUG_MAX_LENGTH = 60;
export const PROJECT_DESCRIPTION_MAX_LENGTH = 2000;
export const URL_MAX_LENGTH = 2048;
export const CREDENTIAL_MAX_LENGTH = 256;

export const PROJECT_MESSAGES = {
  nameRequired: 'Project name is required',
  nameTooLong: `Project name must be at most ${PROJECT_NAME_MAX_LENGTH} characters`,
  domainInvalid: 'Enter a domain such as signatech.com',
  keyInvalid: 'Use 2 to 10 capital letters or digits, starting with a letter, such as QI',
  keyTaken: 'Another project in your organisation already uses this key',
  ownerInvalid: 'The owner must be an active employee of your organisation',
  descriptionTooLong: `Description must be at most ${PROJECT_DESCRIPTION_MAX_LENGTH} characters`,
  baseUrlInvalid: 'Enter a valid http or https URL',
  credentialTooLong: `Must be at most ${CREDENTIAL_MAX_LENGTH} characters`,
  environmentExists: 'This project already has that environment',
  environmentsRequired: 'Pick at least one environment',
  projectNotFound: 'Project not found',
  environmentNotFound: 'Environment not found',
  contextMissing: 'Select a project and environment first',
  contextInvalid: 'The selected project or environment no longer exists',
  notMember: 'You are not a member of this project. Ask an admin or QA lead to add you.',
  memberExists: 'This person is already a member of the project.',
  memberNotFound: 'This person is not a member of the project.',
  memberUserInvalid: 'That user does not exist or is deactivated.',
  noProjects: 'You have not been added to any project yet. Ask an admin or QA lead to add you.',
} as const;

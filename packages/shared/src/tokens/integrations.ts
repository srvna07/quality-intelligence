import type { PastelKey } from '../theme/palette';
import { API_BASE_PATH } from './api';

export const INTEGRATIONS_ROUTE = '/integrations';
export const INTEGRATIONS_CONTROLLER_PATH = 'integrations';
const INTEGRATIONS_API_PATH = `${API_BASE_PATH}/${INTEGRATIONS_CONTROLLER_PATH}`;

export const INTEGRATION_API_ROUTES = {
  list: INTEGRATIONS_API_PATH,
  detail: (id: string) => `${INTEGRATIONS_API_PATH}/${id}`,
  test: (id: string) => `${INTEGRATIONS_API_PATH}/${id}/test`,
  testDraft: `${INTEGRATIONS_API_PATH}/test`,
  containers: `${INTEGRATIONS_API_PATH}/containers`,
  sync: (id: string) => `${INTEGRATIONS_API_PATH}/${id}/sync`,
  disconnect: (id: string) => `${INTEGRATIONS_API_PATH}/${id}/disconnect`,
  reconnect: (id: string) => `${INTEGRATIONS_API_PATH}/${id}/reconnect`,
  assess: (requirementId: string) => `${API_BASE_PATH}/requirements/${requirementId}/assessment`,
  duplicates: (defectId: string) => `${API_BASE_PATH}/defects/${defectId}/duplicates`,
  raise: (defectId: string) => `${API_BASE_PATH}/defects/${defectId}/raise`,
  link: (defectId: string) => `${API_BASE_PATH}/defects/${defectId}/link`,
} as const;

export const INTEGRATION_PROVIDERS = ['github', 'azure_devops'] as const;
export type IntegrationProvider = (typeof INTEGRATION_PROVIDERS)[number];

export const INTEGRATION_PROVIDER_LABELS: Record<IntegrationProvider, string> = {
  github: 'GitHub',
  azure_devops: 'Azure DevOps',
};

export const INTEGRATION_STATUSES = ['connected', 'error', 'disconnected'] as const;
export type IntegrationStatus = (typeof INTEGRATION_STATUSES)[number];

export const INTEGRATION_STATUS_LABELS: Record<IntegrationStatus, string> = {
  connected: 'Connected',
  error: 'Needs attention',
  disconnected: 'Disconnected',
};

export const INTEGRATION_STATUS_ACCENTS: Record<IntegrationStatus, PastelKey> = {
  connected: 'mint',
  error: 'rose',
  disconnected: 'sky',
};

/** Azure DevOps work item types the platform can sync. */
export const AZURE_WORK_ITEM_TYPES = [
  'Epic',
  'Feature',
  'User Story',
  'Product Backlog Item',
  'Requirement',
  'Task',
  'Bug',
] as const;
export type AzureWorkItemType = (typeof AZURE_WORK_ITEM_TYPES)[number];

export const GITHUB_ISSUE_STATES = ['open', 'closed', 'all'] as const;
export type GithubIssueState = (typeof GITHUB_ISSUE_STATES)[number];

export const GITHUB_API_DEFAULT_URL = 'https://api.github.com';
export const GITHUB_NAME_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9._-]{0,99})$/;
export const INTEGRATION_TOKEN_MAX_LENGTH = 1024;
export const INTEGRATION_NAME_MAX_LENGTH = 120;
export const INTEGRATION_SYNC_MAX_ITEMS = 500;
export const INTEGRATION_SYNC_DEFAULT_ITEMS = 200;
export const INTEGRATION_COMMENTS_MAX = 20;
export const DUPLICATE_CANDIDATES_MAX = 10;

export const INTEGRATION_MESSAGES = {
  notFound: 'Integration not found',
  alreadyExists: 'This repository or project is already connected to this project.',
  tokenRequired: 'A token is required to connect.',
  disconnected: 'This integration is disconnected. Reconnect it with a token first.',
  rejected: (provider: string) =>
    `${provider} rejected the credentials or the request. Check the token and its permissions.`,
  notFoundRemote: (provider: string) =>
    `${provider} could not find that repository or project, or the token cannot see it.`,
  unavailable: (provider: string) => `${provider} could not be reached. Try again shortly.`,
  rateLimited: (provider: string, seconds: number) =>
    `${provider} rate limit reached. Try again in about ${Math.max(1, Math.ceil(seconds / 60))} minute(s).`,
  noIntegrationForDefect:
    'Choose where to raise this defect: its requirement has no connected GitHub or Azure DevOps source.',
  defectNotApproved: 'Confirm the defect (status Open) before raising it.',
  alreadyRaised: 'This defect has already been raised.',
} as const;

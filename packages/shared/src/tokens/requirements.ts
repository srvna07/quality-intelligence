import type { PastelKey } from '../theme/palette';
import { API_BASE_PATH } from './api';

export const REQUIREMENTS_CONTROLLER_PATH = 'requirements';
export const AZURE_DEVOPS_CONTROLLER_PATH = 'azure-devops';
export const AZURE_DEVOPS_ENDPOINTS = {
  connection: 'connection',
  import: 'import',
} as const;

const REQUIREMENTS_API_PATH = `${API_BASE_PATH}/${REQUIREMENTS_CONTROLLER_PATH}`;
const AZURE_DEVOPS_API_PATH = `${API_BASE_PATH}/${AZURE_DEVOPS_CONTROLLER_PATH}`;

export const REQUIREMENT_API_ROUTES = {
  list: REQUIREMENTS_API_PATH,
  detail: (requirementId: string) => `${REQUIREMENTS_API_PATH}/${requirementId}`,
  azureConnection: `${AZURE_DEVOPS_API_PATH}/${AZURE_DEVOPS_ENDPOINTS.connection}`,
  azureImport: `${AZURE_DEVOPS_API_PATH}/${AZURE_DEVOPS_ENDPOINTS.import}`,
} as const;

export const REQUIREMENT_PRIORITIES = ['low', 'medium', 'high', 'critical'] as const;
export type RequirementPriority = (typeof REQUIREMENT_PRIORITIES)[number];

export const PRIORITY_LABELS: Record<RequirementPriority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  critical: 'Critical',
};

export const PRIORITY_ACCENTS: Record<RequirementPriority, PastelKey> = {
  low: 'mint',
  medium: 'sky',
  high: 'peach',
  critical: 'rose',
};

export const REQUIREMENT_SOURCES = ['manual', 'azure_devops', 'github'] as const;
export type RequirementSource = (typeof REQUIREMENT_SOURCES)[number];

export const REQUIREMENT_SOURCE_LABELS: Record<RequirementSource, string> = {
  manual: 'Manual',
  azure_devops: 'Azure DevOps',
  github: 'GitHub',
};

export const REQUIREMENT_TITLE_MAX_LENGTH = 300;
export const REQUIREMENT_TEXT_MAX_LENGTH = 20000;
export const REQUIREMENT_TAG_MAX_LENGTH = 50;
export const REQUIREMENT_MAX_TAGS = 20;
export const REQUIREMENT_SEARCH_MAX_LENGTH = 200;

export const AZURE_IMPORT_MAX_ITEMS = 200;
export const AZURE_WIQL_MAX_LENGTH = 32000;
export const AZURE_PAT_MAX_LENGTH = 512;
export const AZURE_PROJECT_MAX_LENGTH = 128;
export const AZURE_STORY_TYPES = ['User Story', 'Product Backlog Item', 'Requirement'] as const;
export const AZURE_DEFAULT_WIQL =
  "SELECT [System.Id] FROM WorkItems WHERE [System.TeamProject] = @project AND [System.WorkItemType] = 'User Story' AND [System.State] <> 'Closed' ORDER BY [System.ChangedDate] DESC";

export const REQUIREMENT_MESSAGES = {
  titleRequired: 'Title is required',
  titleTooLong: `Title must be at most ${REQUIREMENT_TITLE_MAX_LENGTH} characters`,
  textTooLong: `Must be at most ${REQUIREMENT_TEXT_MAX_LENGTH} characters`,
  tagTooLong: `Each tag must be at most ${REQUIREMENT_TAG_MAX_LENGTH} characters`,
  tooManyTags: `Use at most ${REQUIREMENT_MAX_TAGS} tags`,
  notFound: 'Requirement not found',
  azureUrlInvalid:
    'Use https://dev.azure.com/<organization> or https://<organization>.visualstudio.com',
  azureProjectRequired: 'Azure DevOps project is required',
  azurePatRequired: 'A personal access token is required',
  azureNotConnected: 'Connect Azure DevOps for this project first',
  azureIdsRequired: 'Enter at least one work item ID',
  azureTooManyIds: `Import at most ${AZURE_IMPORT_MAX_ITEMS} work items at a time`,
  azureQueryRequired: 'Enter a WIQL query',
  azureRejected: 'Azure DevOps rejected the request. Check the organization, project and PAT.',
  azureUnavailable: 'Azure DevOps could not be reached. Try again shortly.',
} as const;

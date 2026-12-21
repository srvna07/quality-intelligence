import type { RequirementSource } from '@quality-intelligence/shared/tokens';
import { REQUIREMENT_API_ROUTES } from '@quality-intelligence/shared/tokens';
import {
  azureConnectionSchema,
  azureImportResultSchema,
  requirementListSchema,
  requirementSchema,
} from '@quality-intelligence/shared/types';
import type {
  AzureConnection,
  AzureConnectionInput,
  AzureImportInput,
  AzureImportResult,
  Requirement,
  RequirementInput,
} from '@quality-intelligence/shared/types';
import { jsonRequest } from './api-client';
import { authFetchJson } from './authorized-fetch';

export const requirementsQueryKey = (projectId: string | null) => ['requirements', projectId];
export const azureConnectionQueryKey = (projectId: string | null) => [
  'azure-connection',
  projectId,
];

export async function listRequirements(
  search: string,
  source?: RequirementSource,
): Promise<Requirement[]> {
  const params = new URLSearchParams();
  if (search) params.set('search', search);
  if (source) params.set('source', source);
  const query = params.size > 0 ? `?${params}` : '';
  return requirementListSchema.parse(await authFetchJson(`${REQUIREMENT_API_ROUTES.list}${query}`));
}

export async function createRequirement(data: RequirementInput): Promise<Requirement> {
  return requirementSchema.parse(
    await authFetchJson(REQUIREMENT_API_ROUTES.list, jsonRequest('POST', data)),
  );
}

export async function updateRequirement(
  requirementId: string,
  data: RequirementInput,
): Promise<Requirement> {
  return requirementSchema.parse(
    await authFetchJson(REQUIREMENT_API_ROUTES.detail(requirementId), jsonRequest('PATCH', data)),
  );
}

export async function getAzureConnection(): Promise<AzureConnection> {
  return azureConnectionSchema.parse(await authFetchJson(REQUIREMENT_API_ROUTES.azureConnection));
}

export async function saveAzureConnection(data: AzureConnectionInput): Promise<AzureConnection> {
  return azureConnectionSchema.parse(
    await authFetchJson(REQUIREMENT_API_ROUTES.azureConnection, jsonRequest('PUT', data)),
  );
}

export async function importFromAzure(input: AzureImportInput): Promise<AzureImportResult> {
  return azureImportResultSchema.parse(
    await authFetchJson(REQUIREMENT_API_ROUTES.azureImport, jsonRequest('POST', input)),
  );
}

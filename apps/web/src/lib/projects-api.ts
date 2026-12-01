import { PROJECT_API_ROUTES } from '@quality-intelligence/shared/tokens';
import {
  environmentSchema,
  projectListSchema,
  projectSchema,
} from '@quality-intelligence/shared/types';
import type {
  Environment,
  EnvironmentInput,
  Project,
  ProjectCreateInput,
  ProjectInput,
} from '@quality-intelligence/shared/types';
import { deleteRequest, jsonRequest } from './api-client';
import { authFetchJson } from './authorized-fetch';

export const projectsQueryKey = ['projects'] as const;

export async function listProjects(): Promise<Project[]> {
  return projectListSchema.parse(await authFetchJson(PROJECT_API_ROUTES.list));
}

export async function createProject(data: ProjectCreateInput): Promise<Project> {
  return projectSchema.parse(
    await authFetchJson(PROJECT_API_ROUTES.list, jsonRequest('POST', data)),
  );
}

export async function updateProject(projectId: string, data: ProjectInput): Promise<Project> {
  return projectSchema.parse(
    await authFetchJson(PROJECT_API_ROUTES.detail(projectId), jsonRequest('PATCH', data)),
  );
}

export async function deleteProject(projectId: string): Promise<void> {
  await authFetchJson(PROJECT_API_ROUTES.detail(projectId), deleteRequest);
}

export async function deleteEnvironment(projectId: string, environmentId: string): Promise<void> {
  await authFetchJson(PROJECT_API_ROUTES.environment(projectId, environmentId), deleteRequest);
}

export async function createEnvironment(
  projectId: string,
  data: EnvironmentInput,
): Promise<Environment> {
  return environmentSchema.parse(
    await authFetchJson(PROJECT_API_ROUTES.environments(projectId), jsonRequest('POST', data)),
  );
}

export async function updateEnvironment(
  projectId: string,
  environmentId: string,
  data: EnvironmentInput,
): Promise<Environment> {
  return environmentSchema.parse(
    await authFetchJson(
      PROJECT_API_ROUTES.environment(projectId, environmentId),
      jsonRequest('PATCH', data),
    ),
  );
}

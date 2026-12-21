import { PROJECT_API_ROUTES } from '@quality-intelligence/shared/tokens';
import { z } from 'zod';
import {
  environmentSchema,
  projectListSchema,
  projectMemberSchema,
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

export const projectMembersQueryKey = (projectId: string) =>
  ['project-members', projectId] as const;
const memberList = z.array(projectMemberSchema);

export async function listProjectMembers(projectId: string) {
  return memberList.parse(await authFetchJson(PROJECT_API_ROUTES.members(projectId)));
}

export async function listMemberCandidates(projectId: string) {
  return memberList.parse(await authFetchJson(PROJECT_API_ROUTES.memberCandidates(projectId)));
}

export async function addProjectMember(projectId: string, userId: string) {
  return memberList.parse(
    await authFetchJson(PROJECT_API_ROUTES.members(projectId), jsonRequest('POST', { userId })),
  );
}

export async function removeProjectMember(projectId: string, userId: string) {
  return memberList.parse(
    await authFetchJson(PROJECT_API_ROUTES.member(projectId, userId), deleteRequest),
  );
}

import { PROJECT_API_ROUTES } from '@quality-intelligence/shared/tokens';
import { z } from 'zod';
import {
  environmentSchema,
  projectAccessSchema,
  projectCandidateSchema,
  projectListSchema,
  projectMemberSchema,
  projectSchema,
  roleSchema,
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

export async function listMemberCandidates(projectId: string, search = '') {
  const query = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
  return z
    .array(projectCandidateSchema)
    .parse(await authFetchJson(`${PROJECT_API_ROUTES.memberCandidates(projectId)}${query}`));
}

export async function addProjectMembers(projectId: string, userIds: string[], roleId: string) {
  return memberList.parse(
    await authFetchJson(
      PROJECT_API_ROUTES.members(projectId),
      jsonRequest('POST', { userIds, roleId }),
    ),
  );
}

export async function changeProjectMemberRole(projectId: string, userId: string, roleId: string) {
  return memberList.parse(
    await authFetchJson(
      PROJECT_API_ROUTES.member(projectId, userId),
      jsonRequest('PATCH', { roleId }),
    ),
  );
}

export const projectRolesQueryKey = (projectId: string) => ['project-roles', projectId] as const;

/** Active project roles with their permissions, for the role picker. */
export async function listProjectRoles(projectId: string) {
  return z.array(roleSchema).parse(await authFetchJson(PROJECT_API_ROUTES.roles(projectId)));
}

export const projectAccessQueryKey = (projectId: string) => ['project-access', projectId] as const;

export async function getProjectAccess(projectId: string) {
  return projectAccessSchema.parse(await authFetchJson(PROJECT_API_ROUTES.access(projectId)));
}

export async function removeProjectMember(projectId: string, userId: string) {
  return memberList.parse(
    await authFetchJson(PROJECT_API_ROUTES.member(projectId, userId), deleteRequest),
  );
}

import { z } from 'zod';
import { RBAC_API_ROUTES, type PermissionScope } from '@quality-intelligence/shared/tokens';
import {
  accessCheckResultSchema,
  auditLogSchema,
  effectiveAccessSchema,
  emailDeliverySchema,
  emailSettingsSchema,
  emailTestResultSchema,
  employeePageSchema,
  employeeSchema,
  invitationPreviewSchema,
  invitationSchema,
  invitationSendResultSchema,
  organizationSchema,
  organizationSummarySchema,
  permissionEntrySchema,
  roleMemberSchema,
  roleSchema,
  type AssignProjectsInput,
  type CreateEmployeeInput,
  type CreateInvitationInput,
  type EmailSettingsInput,
  type EmployeeListQuery,
  type InvitationListQuery,
  type OrganizationUpdateInput,
  type RoleInput,
  type RoleUpdateInput,
  type UpdateEmployeeInput,
} from '@quality-intelligence/shared/types';
import { deleteRequest, fetchJson, jsonRequest } from './api-client';
import { authFetchJson } from './authorized-fetch';

/** Query keys for the administration screens; invalidate rbacKeys.all after any change. */
export const rbacKeys = {
  all: ['rbac'] as const,
  organization: ['rbac', 'organization'] as const,
  summary: ['rbac', 'summary'] as const,
  permissions: ['rbac', 'permissions'] as const,
  roles: ['rbac', 'roles'] as const,
  roleMembers: (roleId: string) => ['rbac', 'roles', roleId, 'members'] as const,
  roleHistory: (roleId: string) => ['rbac', 'roles', roleId, 'history'] as const,
  employees: (query: EmployeeListQuery) => ['rbac', 'employees', query] as const,
  employee: (userId: string) => ['rbac', 'employee', userId] as const,
  access: (userId: string) => ['rbac', 'access', userId] as const,
  invitations: (query: InvitationListQuery) => ['rbac', 'invitations', query] as const,
  email: ['rbac', 'email'] as const,
  deliveries: ['rbac', 'deliveries'] as const,
};

const post = (path: string, body?: unknown) => authFetchJson(path, jsonRequest('POST', body ?? {}));
const patch = (path: string, body: unknown) => authFetchJson(path, jsonRequest('PATCH', body));

const queryString = (values: Record<string, string | number | undefined>) => {
  const params = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => {
    if (value !== undefined && value !== '') params.set(key, String(value));
  });
  const text = params.toString();
  return text ? `?${text}` : '';
};

// ---------------------------------------------------------------- organisation

export const getOrganization = async () =>
  organizationSchema.parse(await authFetchJson(RBAC_API_ROUTES.organization));

export const updateOrganization = async (input: OrganizationUpdateInput) =>
  organizationSchema.parse(await patch(RBAC_API_ROUTES.organization, input));

export const getOrganizationSummary = async () =>
  organizationSummarySchema.parse(await authFetchJson(RBAC_API_ROUTES.organizationSummary));

export const listPermissions = async () =>
  z.array(permissionEntrySchema).parse(await authFetchJson(RBAC_API_ROUTES.permissions));

export const checkAccess = async (userId: string, permission: string, projectId?: string) =>
  accessCheckResultSchema.parse(
    await authFetchJson(
      `${RBAC_API_ROUTES.accessCheck}${queryString({ userId, permission, projectId })}`,
    ),
  );

// ---------------------------------------------------------------- roles

export const listRoles = async (scope?: PermissionScope) =>
  z
    .array(roleSchema)
    .parse(await authFetchJson(`${RBAC_API_ROUTES.roles}${queryString({ scope })}`));

export const createRole = async (input: RoleInput) =>
  roleSchema.parse(await post(RBAC_API_ROUTES.roles, input));

export const updateRole = async (roleId: string, input: RoleUpdateInput) =>
  roleSchema.parse(await patch(RBAC_API_ROUTES.role(roleId), input));

export const duplicateRole = async (roleId: string, name: string) =>
  roleSchema.parse(await post(RBAC_API_ROUTES.roleDuplicate(roleId), { name }));

export const deleteRole = async (roleId: string) => {
  await authFetchJson(RBAC_API_ROUTES.role(roleId), deleteRequest);
};

export const listRoleMembers = async (roleId: string) =>
  z.array(roleMemberSchema).parse(await authFetchJson(RBAC_API_ROUTES.roleMembers(roleId)));

export const listRoleHistory = async (roleId: string) =>
  z.array(auditLogSchema).parse(await authFetchJson(RBAC_API_ROUTES.roleHistory(roleId)));

// ---------------------------------------------------------------- employees

export const listEmployees = async (query: EmployeeListQuery) =>
  employeePageSchema.parse(
    await authFetchJson(
      `${RBAC_API_ROUTES.employees}${queryString({
        search: query.search,
        status: query.status,
        roleId: query.roleId,
        projectId: query.projectId,
        page: query.page as number | undefined,
        pageSize: query.pageSize as number | undefined,
      })}`,
    ),
  );

export const createEmployee = async (input: CreateEmployeeInput) =>
  employeeSchema.parse(await post(RBAC_API_ROUTES.employees, input));

export const updateEmployee = async (userId: string, input: UpdateEmployeeInput) =>
  employeeSchema.parse(await patch(RBAC_API_ROUTES.employee(userId), input));

export const assignEmployeeProjects = async (userId: string, input: AssignProjectsInput) =>
  employeeSchema.parse(await post(RBAC_API_ROUTES.employeeProjects(userId), input));

export const removeEmployeeProject = async (userId: string, projectId: string) =>
  employeeSchema.parse(
    await authFetchJson(RBAC_API_ROUTES.employeeProject(userId, projectId), deleteRequest),
  );

export type EmployeeStatusAction = 'suspend' | 'activate' | 'deactivate';

export const setEmployeeStatus = async (userId: string, action: EmployeeStatusAction) => {
  const route = {
    suspend: RBAC_API_ROUTES.employeeSuspend,
    activate: RBAC_API_ROUTES.employeeActivate,
    deactivate: RBAC_API_ROUTES.employeeDeactivate,
  }[action];
  return employeeSchema.parse(await post(route(userId)));
};

export const resetEmployeePassword = async (userId: string, password: string) =>
  employeeSchema.parse(await post(RBAC_API_ROUTES.employeeResetPassword(userId), { password }));

export const removeEmployee = async (userId: string) => {
  await authFetchJson(RBAC_API_ROUTES.employee(userId), deleteRequest);
};

export const getEffectiveAccess = async (userId: string) =>
  effectiveAccessSchema.parse(await authFetchJson(RBAC_API_ROUTES.employeeAccess(userId)));

// ---------------------------------------------------------------- invitations

export const listInvitations = async (query: InvitationListQuery) =>
  z
    .array(invitationSchema)
    .parse(
      await authFetchJson(
        `${RBAC_API_ROUTES.invitations}${queryString({ status: query.status, search: query.search })}`,
      ),
    );

export const createInvitation = async (input: CreateInvitationInput) =>
  invitationSendResultSchema.parse(await post(RBAC_API_ROUTES.invitations, input));

export const resendInvitation = async (invitationId: string) =>
  invitationSendResultSchema.parse(await post(RBAC_API_ROUTES.invitationResend(invitationId)));

export const revokeInvitation = async (invitationId: string) =>
  invitationSchema.parse(await post(RBAC_API_ROUTES.invitationRevoke(invitationId)));

/** Public: the invitation page runs before the person has an account, so no token is sent. */
const publicPost = (path: string, body: unknown) => fetchJson(path, jsonRequest('POST', body));

export const previewInvitation = async (token: string) =>
  invitationPreviewSchema.parse(await publicPost(RBAC_API_ROUTES.invitationPreview, { token }));

export const acceptInvitation = async (input: {
  token: string;
  firstName: string;
  lastName: string;
  password: string;
}) =>
  z.object({ email: z.string() }).parse(await publicPost(RBAC_API_ROUTES.invitationAccept, input));

// ---------------------------------------------------------------- email

export const getEmailSettings = async () =>
  emailSettingsSchema.parse(await authFetchJson(RBAC_API_ROUTES.emailSettings));

export const saveEmailSettings = async (input: EmailSettingsInput) =>
  emailSettingsSchema.parse(
    await authFetchJson(RBAC_API_ROUTES.emailSettings, jsonRequest('PUT', input)),
  );

export const sendTestEmail = async (to: string) =>
  emailTestResultSchema.parse(await post(RBAC_API_ROUTES.emailTest, { to }));

export const listEmailDeliveries = async () =>
  z.array(emailDeliverySchema).parse(await authFetchJson(RBAC_API_ROUTES.emailDeliveries));

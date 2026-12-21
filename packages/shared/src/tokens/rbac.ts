import { API_BASE_PATH } from './api';

/**
 * Permission catalogue. This file is the single source of truth for what an organisation or
 * project role can grant. The API enforces these keys on every route; the web app only uses
 * them to decide what to show. System role permissions are synced from here at start-up.
 */

export const PERMISSION_SCOPES = ['organization', 'project'] as const;
export type PermissionScope = (typeof PERMISSION_SCOPES)[number];

export const PERMISSION_SCOPE_LABELS: Record<PermissionScope, string> = {
  organization: 'Organisation',
  project: 'Project',
};

export const PERMISSION_MODULES = [
  'dashboard',
  'requirements',
  'automation',
  'defects',
  'ai',
  'integrations',
  'projects',
  'administration',
] as const;
export type PermissionModule = (typeof PERMISSION_MODULES)[number];

export const PERMISSION_MODULE_LABELS: Record<PermissionModule, string> = {
  dashboard: 'Dashboard and reports',
  requirements: 'Requirements and test design',
  automation: 'Test automation',
  defects: 'Defects',
  ai: 'AI agents and skills',
  integrations: 'Integrations',
  projects: 'Projects',
  administration: 'Administration',
};

interface PermissionDefinition {
  module: PermissionModule;
  scope: PermissionScope;
  label: string;
}

const project = (module: PermissionModule, label: string): PermissionDefinition => ({
  module,
  scope: 'project',
  label,
});
const organization = (module: PermissionModule, label: string): PermissionDefinition => ({
  module,
  scope: 'organization',
  label,
});

export const PERMISSION_CATALOG = {
  'dashboard:view': project('dashboard', 'View the project dashboard'),
  'quality-insights:view': project('dashboard', 'View quality insights'),
  'reports:view': project('dashboard', 'View reports and release readiness'),
  'reports:export': project('dashboard', 'Export reports'),

  'requirements:view': project('requirements', 'View requirements'),
  'requirements:create': project('requirements', 'Create and import requirements'),
  'requirements:edit': project('requirements', 'Edit requirements'),
  'requirements:delete': project('requirements', 'Delete requirements'),
  'traceability:view': project('requirements', 'View traceability and coverage'),
  'traceability:manage': project('requirements', 'Run coverage analysis and apply gaps'),
  'scenarios:view': project('requirements', 'View test scenarios'),
  'scenarios:create': project('requirements', 'Generate test scenarios'),
  'scenarios:edit': project('requirements', 'Edit test scenarios'),
  'scenarios:delete': project('requirements', 'Delete test scenarios'),
  'scenarios:approve': project('requirements', 'Approve or reject test scenarios'),
  'test-cases:view': project('requirements', 'View test cases'),
  'test-cases:create': project('requirements', 'Generate test cases'),
  'test-cases:edit': project('requirements', 'Edit test cases'),
  'test-cases:delete': project('requirements', 'Delete test cases'),
  'test-cases:approve': project('requirements', 'Approve or reject test cases'),

  'test-scripts:view': project('automation', 'View test scripts'),
  'test-scripts:create': project('automation', 'Generate test scripts'),
  'test-scripts:edit': project('automation', 'Edit test scripts and request healing'),
  'test-scripts:delete': project('automation', 'Delete test scripts'),
  'test-scripts:approve': project('automation', 'Approve or reject healing proposals'),
  'test-runs:view': project('automation', 'View test runs'),
  'test-runs:execute': project('automation', 'Start test runs'),
  'test-runs:cancel': project('automation', 'Stop test runs'),
  'test-results:view': project('automation', 'View results, artifacts and investigations'),

  'defects:view': project('defects', 'View defects'),
  'defects:create': project('defects', 'Create defects'),
  'defects:edit': project('defects', 'Edit defects'),
  'defects:delete': project('defects', 'Delete defects'),
  'defects:approve': project('defects', 'Confirm or reject defects'),
  'defects:submit-to-github': project('defects', 'Raise or link defects in GitHub'),
  'defects:submit-to-azure-devops': project('defects', 'Raise or link defects in Azure DevOps'),

  'ai-agents:view': project('ai', 'View AI agents and their tools'),
  'ai-agents:execute': project('ai', 'Run AI agents (investigations, assessments)'),
  'ai-agents:manage': organization('ai', 'Manage AI agents'),
  'ai-workflows:execute': project('ai', 'Run AI workflows (generation, analysis)'),
  'ai-activity:view': project('ai', 'View AI activity and budget'),
  'ai-configuration:manage': project('ai', 'Change the project AI budget'),
  'skills:view': organization('ai', 'View skills'),
  'skills:create': organization('ai', 'Create and import skills'),
  'skills:edit': organization('ai', 'Edit skills and propose versions'),
  'skills:delete': organization('ai', 'Deactivate skills'),
  'skills:approve': organization('ai', 'Approve skill versions and change protected skills'),

  'integrations:view': project('integrations', 'View integrations'),
  'integrations:configure': project('integrations', 'Connect, test and sync integrations'),
  'integrations:disconnect': project('integrations', 'Disconnect and remove integrations'),
  'github:manage': project('integrations', 'Manage GitHub connections'),
  'azure-devops:manage': project('integrations', 'Manage Azure DevOps connections'),
  'integration-credentials:manage': project('integrations', 'Enter or replace integration credentials'),

  'projects:view': project('projects', 'Open the project'),
  'projects:create': organization('projects', 'Create projects'),
  'projects:edit': project('projects', 'Edit project details'),
  'projects:delete': project('projects', 'Delete the project'),
  'projects:manage-members': project('projects', 'Add, remove and change project members'),
  'projects:manage-settings': project('projects', 'Manage environments and project settings'),
  'projects:access-all': organization('projects', 'Full access to every project in the organisation'),

  'employees:view': organization('administration', 'View the employee directory'),
  'employees:invite': organization('administration', 'Invite and add employees'),
  'employees:edit': organization('administration', 'Edit employees and their roles'),
  'employees:deactivate': organization('administration', 'Suspend, deactivate and reactivate employees'),
  'employees:remove': organization('administration', 'Remove employees from the organisation'),
  'roles:view': organization('administration', 'View roles'),
  'roles:create': organization('administration', 'Create and duplicate roles'),
  'roles:edit': organization('administration', 'Edit, activate and deactivate roles'),
  'roles:delete': organization('administration', 'Delete unused custom roles'),
  'permissions:assign': organization('administration', 'Assign permissions to roles'),
  'invitations:manage': organization('administration', 'Resend and revoke invitations'),
  'audit-logs:view': organization('administration', 'View audit logs'),
  'organisation:manage': organization('administration', 'Edit organisation details and policies'),
  'organisation:manage-ownership': organization('administration', 'Assign or remove organisation owners'),
  'email-settings:manage': organization('administration', 'Configure email delivery'),
} as const satisfies Record<string, PermissionDefinition>;

export type PermissionKey = keyof typeof PERMISSION_CATALOG;
export const PERMISSION_KEYS = Object.keys(PERMISSION_CATALOG) as PermissionKey[];

export const permissionsInScope = (scope: PermissionScope): PermissionKey[] =>
  PERMISSION_KEYS.filter((key) => PERMISSION_CATALOG[key].scope === scope);

export const ORGANIZATION_PERMISSIONS = permissionsInScope('organization');
export const PROJECT_PERMISSIONS = permissionsInScope('project');

export const isPermissionKey = (value: string): value is PermissionKey =>
  Object.prototype.hasOwnProperty.call(PERMISSION_CATALOG, value);

/** Org permission that grants every project permission in every project of the organisation. */
export const ACCESS_ALL_PROJECTS: PermissionKey = 'projects:access-all';
/** Org permission needed to give or take away the Owner role. */
export const MANAGE_OWNERSHIP: PermissionKey = 'organisation:manage-ownership';

const viewPermissions = PROJECT_PERMISSIONS.filter((key) => key.endsWith(':view'));

export const ROLE_SCOPES = PERMISSION_SCOPES;
export type RoleScope = PermissionScope;

export const SYSTEM_ORG_ROLES = {
  'org-owner': {
    name: 'Organisation Owner',
    description: 'Full control of the organisation, its owners and every project.',
    permissions: ORGANIZATION_PERMISSIONS,
  },
  'org-admin': {
    name: 'Organisation Administrator',
    description: 'Manages employees, roles, projects and settings. Cannot change owners.',
    permissions: ORGANIZATION_PERMISSIONS.filter((key) => key !== MANAGE_OWNERSHIP),
  },
  'org-member': {
    name: 'Organisation Member',
    description: 'Belongs to the organisation. Project access comes from project roles.',
    permissions: ['skills:view'] as PermissionKey[],
  },
} as const satisfies Record<string, { name: string; description: string; permissions: readonly PermissionKey[] }>;
export type SystemOrgRoleKey = keyof typeof SYSTEM_ORG_ROLES;

const qaLeadPermissions: PermissionKey[] = [
  ...viewPermissions,
  'reports:export',
  'requirements:create',
  'requirements:edit',
  'requirements:delete',
  'traceability:manage',
  'scenarios:create',
  'scenarios:edit',
  'scenarios:delete',
  'scenarios:approve',
  'test-cases:create',
  'test-cases:edit',
  'test-cases:delete',
  'test-cases:approve',
  'test-scripts:create',
  'test-scripts:edit',
  'test-scripts:delete',
  'test-scripts:approve',
  'test-runs:execute',
  'test-runs:cancel',
  'defects:create',
  'defects:edit',
  'defects:delete',
  'defects:approve',
  'defects:submit-to-github',
  'defects:submit-to-azure-devops',
  'ai-agents:execute',
  'ai-workflows:execute',
  'ai-configuration:manage',
  'integrations:configure',
  'integrations:disconnect',
  'github:manage',
  'azure-devops:manage',
  'integration-credentials:manage',
  'projects:edit',
  'projects:manage-members',
  'projects:manage-settings',
];

const qaEngineerPermissions: PermissionKey[] = [
  ...viewPermissions,
  'requirements:create',
  'requirements:edit',
  'traceability:manage',
  'scenarios:create',
  'scenarios:edit',
  'test-cases:create',
  'test-cases:edit',
  'test-scripts:create',
  'test-scripts:edit',
  'test-runs:execute',
  'test-runs:cancel',
  'defects:create',
  'defects:edit',
  'ai-agents:execute',
  'ai-workflows:execute',
];

export const SYSTEM_PROJECT_ROLES = {
  'project-admin': {
    name: 'Project Administrator',
    description: 'Every permission in the project, including deleting it.',
    permissions: PROJECT_PERMISSIONS,
  },
  'project-manager': {
    name: 'Project Manager',
    description: 'Runs the project: members, settings, approvals and reports.',
    permissions: [
      ...viewPermissions,
      'reports:export',
      'requirements:create',
      'requirements:edit',
      'requirements:delete',
      'traceability:manage',
      'scenarios:approve',
      'test-cases:approve',
      'test-runs:execute',
      'defects:create',
      'defects:edit',
      'defects:approve',
      'defects:submit-to-github',
      'defects:submit-to-azure-devops',
      'ai-workflows:execute',
      'ai-configuration:manage',
      'projects:edit',
      'projects:manage-members',
      'projects:manage-settings',
    ] as PermissionKey[],
  },
  'qa-lead': {
    name: 'QA Lead',
    description: 'Owns test design and automation, approves work and manages integrations.',
    permissions: qaLeadPermissions,
  },
  'qa-engineer': {
    name: 'QA Engineer',
    description: 'Designs, automates and runs tests and logs defects.',
    permissions: qaEngineerPermissions,
  },
  developer: {
    name: 'Developer',
    description: 'Reads test work, runs tests and updates defects.',
    permissions: [
      ...viewPermissions,
      'test-runs:execute',
      'defects:create',
      'defects:edit',
    ] as PermissionKey[],
  },
  viewer: {
    name: 'Viewer',
    description: 'Read-only access to the project.',
    permissions: viewPermissions,
  },
} as const satisfies Record<string, { name: string; description: string; permissions: readonly PermissionKey[] }>;
export type SystemProjectRoleKey = keyof typeof SYSTEM_PROJECT_ROLES;

export const DEFAULT_ORG_ROLE_KEY: SystemOrgRoleKey = 'org-member';
export const OWNER_ROLE_KEY: SystemOrgRoleKey = 'org-owner';
export const DEFAULT_PROJECT_ROLE_KEY: SystemProjectRoleKey = 'qa-engineer';
export const PROJECT_CREATOR_ROLE_KEY: SystemProjectRoleKey = 'project-admin';

export const MEMBER_STATUSES = ['active', 'suspended'] as const;
export type MemberStatus = (typeof MEMBER_STATUSES)[number];

/** What the directory shows: suspended is an org-level hold, deactivated is the account. */
export const EMPLOYEE_STATUSES = ['active', 'suspended', 'deactivated', 'invited'] as const;
export type EmployeeStatus = (typeof EMPLOYEE_STATUSES)[number];
export const EMPLOYEE_STATUS_LABELS: Record<EmployeeStatus, string> = {
  active: 'Active',
  suspended: 'Suspended',
  deactivated: 'Deactivated',
  invited: 'Invited',
};

export const PROJECT_STATUSES = ['active', 'on_hold', 'archived'] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];
export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  active: 'Active',
  on_hold: 'On hold',
  archived: 'Archived',
};

export const INVITATION_STATUSES = ['pending', 'accepted', 'expired', 'revoked'] as const;
export type InvitationStatus = (typeof INVITATION_STATUSES)[number];
export const INVITATION_STATUS_LABELS: Record<InvitationStatus, string> = {
  pending: 'Pending',
  accepted: 'Accepted',
  expired: 'Expired',
  revoked: 'Revoked',
};

export const EMAIL_DELIVERY_STATUSES = ['sent', 'failed'] as const;
export type EmailDeliveryStatus = (typeof EMAIL_DELIVERY_STATUSES)[number];

export const SMTP_SECURITY_MODES = ['starttls', 'ssl', 'none'] as const;
export type SmtpSecurityMode = (typeof SMTP_SECURITY_MODES)[number];
export const SMTP_SECURITY_LABELS: Record<SmtpSecurityMode, string> = {
  starttls: 'STARTTLS (port 587)',
  ssl: 'SSL/TLS (port 465)',
  none: 'None (local relays only)',
};
export const GMAIL_SMTP_DEFAULTS = {
  host: 'smtp.gmail.com',
  port: 587,
  security: 'starttls' as SmtpSecurityMode,
};

export const INVITATION_DEFAULT_TTL_HOURS = 72;
export const INVITATION_MAX_PROJECTS = 25;
export const INVITATION_TOKEN_MIN_LENGTH = 32;
export const ROLE_NAME_MAX_LENGTH = 80;
export const ROLE_DESCRIPTION_MAX_LENGTH = 400;
export const ORG_NAME_MAX_LENGTH = 120;
export const EMPLOYEE_FIELD_MAX_LENGTH = 120;
export const PROJECT_KEY_PATTERN = /^[A-Z][A-Z0-9]{1,9}$/;
export const LOGO_URL_MAX_LENGTH = 2048;
export const DIRECTORY_PAGE_SIZE = 25;
export const DIRECTORY_MAX_PAGE_SIZE = 100;

export const ACCEPT_INVITATION_ROUTE = '/accept-invitation';
export const ADMIN_ROUTE = '/admin';
export const ADMIN_SECTIONS = [
  'organization',
  'employees',
  'roles',
  'permissions',
  'projects',
  'invitations',
  'email',
  'access',
  'audit',
] as const;
export type AdminSection = (typeof ADMIN_SECTIONS)[number];
export const ADMIN_SECTION_LABELS: Record<AdminSection, string> = {
  organization: 'Organisation overview',
  employees: 'Employees',
  roles: 'Roles',
  permissions: 'Permissions',
  projects: 'Projects and members',
  invitations: 'Invitations',
  email: 'Email configuration',
  access: 'Access control',
  audit: 'Audit logs',
};
/** The permission that opens each admin section. */
export const ADMIN_SECTION_PERMISSIONS: Record<AdminSection, PermissionKey> = {
  organization: 'employees:view',
  employees: 'employees:view',
  roles: 'roles:view',
  permissions: 'roles:view',
  projects: 'employees:view',
  invitations: 'employees:invite',
  email: 'email-settings:manage',
  access: 'employees:view',
  audit: 'audit-logs:view',
};
export const adminRoute = (section: AdminSection) => `${ADMIN_ROUTE}/${section}`;

const orgPath = `${API_BASE_PATH}/organization`;
const rolesPath = `${API_BASE_PATH}/roles`;
const invitationsPath = `${API_BASE_PATH}/invitations`;
const employeesPath = `${API_BASE_PATH}/employees`;

export const ORGANIZATION_CONTROLLER_PATH = 'organization';
export const ROLES_CONTROLLER_PATH = 'roles';
export const INVITATIONS_CONTROLLER_PATH = 'invitations';
export const EMPLOYEES_CONTROLLER_PATH = 'employees';

export const RBAC_API_ROUTES = {
  organization: orgPath,
  organizationSummary: `${orgPath}/summary`,
  permissions: `${orgPath}/permissions`,
  accessCheck: `${orgPath}/access`,
  emailSettings: `${orgPath}/email`,
  emailTest: `${orgPath}/email/test`,
  emailDeliveries: `${orgPath}/email/deliveries`,
  roles: rolesPath,
  role: (roleId: string) => `${rolesPath}/${roleId}`,
  roleDuplicate: (roleId: string) => `${rolesPath}/${roleId}/duplicate`,
  roleMembers: (roleId: string) => `${rolesPath}/${roleId}/members`,
  roleHistory: (roleId: string) => `${rolesPath}/${roleId}/history`,
  employees: employeesPath,
  employee: (userId: string) => `${employeesPath}/${userId}`,
  employeeAccess: (userId: string) => `${employeesPath}/${userId}/access`,
  employeeProjects: (userId: string) => `${employeesPath}/${userId}/projects`,
  employeeSuspend: (userId: string) => `${employeesPath}/${userId}/suspend`,
  employeeActivate: (userId: string) => `${employeesPath}/${userId}/activate`,
  employeeDeactivate: (userId: string) => `${employeesPath}/${userId}/deactivate`,
  employeeResetPassword: (userId: string) => `${employeesPath}/${userId}/reset-password`,
  employeeProject: (userId: string, projectId: string) =>
    `${employeesPath}/${userId}/projects/${projectId}`,
  invitations: invitationsPath,
  invitation: (invitationId: string) => `${invitationsPath}/${invitationId}`,
  invitationResend: (invitationId: string) => `${invitationsPath}/${invitationId}/resend`,
  invitationRevoke: (invitationId: string) => `${invitationsPath}/${invitationId}/revoke`,
  invitationPreview: `${invitationsPath}/public/preview`,
  invitationAccept: `${invitationsPath}/public/accept`,
  projectAccess: (projectId: string) => `${API_BASE_PATH}/projects/${projectId}/access`,
  projectMemberRole: (projectId: string, userId: string) =>
    `${API_BASE_PATH}/projects/${projectId}/members/${userId}`,
} as const;

export const RBAC_MESSAGES = {
  forbidden: 'You do not have permission to do this.',
  roleNotFound: 'Role not found',
  roleScopeMismatch: 'That role cannot be used here.',
  roleInactive: 'That role is deactivated.',
  roleNameTaken: 'A role with this name already exists.',
  systemRoleLocked: 'System roles cannot be changed or deleted. Duplicate the role instead.',
  roleInUse: 'This role is still assigned to employees or invitations.',
  unknownPermission: 'One or more permissions are not recognised.',
  permissionScope: 'A role can only hold permissions from its own scope.',
  escalation: 'You can only grant permissions that you hold yourself.',
  ownershipRequired: 'Only an organisation owner can give or remove the owner role.',
  lastOwner: 'The organisation needs at least one active owner.',
  selfChange: 'You cannot change your own role or account status.',
  employeeNotFound: 'Employee not found',
  employeeInactive: 'This employee is not active.',
  employeeIdTaken: 'Another employee already has this employee ID.',
  alreadyEmployee: 'This person is already an employee of your organisation.',
  emailInOtherOrganization: 'This email address already has an account.',
  invitationPending: 'An invitation is already pending for this email address.',
  invitationNotFound: 'Invitation not found',
  invitationInvalid: 'This invitation link is not valid. Ask for a new invitation.',
  invitationExpired: 'This invitation has expired. Ask for a new invitation.',
  invitationRevoked: 'This invitation was cancelled.',
  invitationUsed: 'This invitation has already been accepted.',
  invitationNotPending: 'Only pending invitations can be resent or cancelled.',
  projectNotInOrganization: 'One or more projects do not belong to your organisation.',
  memberProjectNotFound: 'This employee is not a member of that project.',
  emailNotConfigured: 'Email delivery is not configured yet. Ask an administrator to set it up.',
  emailSendFailed: 'The email could not be sent. Check the email configuration.',
  emailPasswordRequired: 'Enter the SMTP password (for Gmail, an App Password).',
  emailTestSent: 'Test email sent.',
  orgSlugTaken: 'This organisation address is already in use.',
  noOrganization: 'Your account is not part of an organisation.',
} as const;

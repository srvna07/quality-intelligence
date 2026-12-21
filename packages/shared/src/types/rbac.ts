import { z } from 'zod';
import {
  DIRECTORY_MAX_PAGE_SIZE,
  DIRECTORY_PAGE_SIZE,
  EMAIL_DELIVERY_STATUSES,
  EMPLOYEE_FIELD_MAX_LENGTH,
  EMPLOYEE_STATUSES,
  INVITATION_MAX_PROJECTS,
  INVITATION_STATUSES,
  INVITATION_TOKEN_MIN_LENGTH,
  LOGO_URL_MAX_LENGTH,
  ORG_NAME_MAX_LENGTH,
  PERMISSION_MODULES,
  PERMISSION_SCOPES,
  PROJECT_STATUSES,
  ROLE_DESCRIPTION_MAX_LENGTH,
  ROLE_NAME_MAX_LENGTH,
  SMTP_SECURITY_MODES,
} from '../tokens/rbac';
import { emailSchema, passwordSchema, personNameSchema } from './auth';

const optionalField = z
  .string()
  .trim()
  .max(EMPLOYEE_FIELD_MAX_LENGTH)
  .transform((value) => value || null)
  .nullable()
  .optional();

const emailListSchema = z
  .array(
    z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9.-]+\.[a-z]{2,}$/, 'Enter a domain such as example.com'),
  )
  .max(20);

export const organizationSettingsSchema = z.object({
  invitationTtlHours: z.number().int().min(1).max(720).default(72),
  /** Empty means invitations may go to any address. */
  allowedEmailDomains: emailListSchema.default([]),
  /** When true an invitation must give at least one project. */
  requireProjectOnInvite: z.boolean().default(false),
});
export type OrganizationSettings = z.infer<typeof organizationSettingsSchema>;

export const organizationSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  slug: z.string(),
  logoUrl: z.string().nullable(),
  description: z.string().nullable(),
  website: z.string().nullable(),
  settings: organizationSettingsSchema,
  createdAt: z.coerce.date(),
});
export type Organization = z.infer<typeof organizationSchema>;

export const organizationUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(ORG_NAME_MAX_LENGTH),
    logoUrl: z
      .string()
      .trim()
      .max(LOGO_URL_MAX_LENGTH)
      .refine((value) => value === '' || /^https:\/\//i.test(value), 'Use an https:// image URL')
      .transform((value) => value || null)
      .nullable(),
    description: z
      .string()
      .trim()
      .max(2000)
      .transform((value) => value || null)
      .nullable(),
    website: z
      .string()
      .trim()
      .max(LOGO_URL_MAX_LENGTH)
      .refine((value) => value === '' || /^https?:\/\//i.test(value), 'Use an http(s):// URL')
      .transform((value) => value || null)
      .nullable(),
    settings: organizationSettingsSchema.partial(),
  })
  .partial();
export type OrganizationUpdateInput = z.input<typeof organizationUpdateSchema>;

export const personRefSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  email: z.string(),
});
export type PersonRef = z.infer<typeof personRefSchema>;

export const organizationSummarySchema = z.object({
  organization: organizationSchema,
  employees: z.object({
    active: z.number().int(),
    suspended: z.number().int(),
    deactivated: z.number().int(),
  }),
  pendingInvitations: z.number().int(),
  projects: z.number().int(),
  roles: z.number().int(),
  owners: z.array(personRefSchema),
  administrators: z.array(personRefSchema),
  emailConfigured: z.boolean(),
});
export type OrganizationSummary = z.infer<typeof organizationSummarySchema>;

export const permissionEntrySchema = z.object({
  key: z.string(),
  module: z.enum(PERMISSION_MODULES),
  scope: z.enum(PERMISSION_SCOPES),
  label: z.string(),
});
export type PermissionEntry = z.infer<typeof permissionEntrySchema>;

export const roleRefSchema = z.object({
  id: z.string().uuid(),
  key: z.string(),
  name: z.string(),
});
export type RoleRef = z.infer<typeof roleRefSchema>;

export const roleSchema = roleRefSchema.extend({
  description: z.string().nullable(),
  scope: z.enum(PERMISSION_SCOPES),
  isSystem: z.boolean(),
  isActive: z.boolean(),
  permissions: z.array(z.string()),
  memberCount: z.number().int(),
  invitationCount: z.number().int(),
  updatedAt: z.coerce.date(),
});
export type Role = z.infer<typeof roleSchema>;

export const roleInputSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(ROLE_NAME_MAX_LENGTH),
  description: z
    .string()
    .trim()
    .max(ROLE_DESCRIPTION_MAX_LENGTH)
    .transform((value) => value || null)
    .nullable()
    .optional(),
  scope: z.enum(PERMISSION_SCOPES),
  permissions: z.array(z.string()).max(200),
});
export type RoleInput = z.input<typeof roleInputSchema>;

export const roleUpdateSchema = roleInputSchema
  .omit({ scope: true })
  .extend({ isActive: z.boolean() })
  .partial();
export type RoleUpdateInput = z.input<typeof roleUpdateSchema>;

export const roleDuplicateSchema = z.object({
  name: z.string().trim().min(1).max(ROLE_NAME_MAX_LENGTH),
});
export type RoleDuplicateInput = z.input<typeof roleDuplicateSchema>;

export const roleMemberSchema = z.object({
  userId: z.string().uuid(),
  name: z.string(),
  email: z.string(),
  projectId: z.string().uuid().nullable(),
  projectName: z.string().nullable(),
});
export type RoleMember = z.infer<typeof roleMemberSchema>;

export const projectAssignmentSchema = z.object({
  projectId: z.string().uuid(),
  roleId: z.string().uuid(),
});
export type ProjectAssignment = z.infer<typeof projectAssignmentSchema>;

const assignmentListSchema = z
  .array(projectAssignmentSchema)
  .max(INVITATION_MAX_PROJECTS)
  .refine(
    (items) => new Set(items.map((item) => item.projectId)).size === items.length,
    'Each project can only be listed once',
  );

export const employeeProjectSchema = z.object({
  projectId: z.string().uuid(),
  projectName: z.string(),
  projectKey: z.string().nullable(),
  role: roleRefSchema,
});
export type EmployeeProject = z.infer<typeof employeeProjectSchema>;

export const employeeSchema = z.object({
  id: z.string().uuid(),
  email: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  employeeId: z.string().nullable(),
  department: z.string().nullable(),
  designation: z.string().nullable(),
  orgRole: roleRefSchema,
  status: z.enum(EMPLOYEE_STATUSES),
  invitationStatus: z.enum(INVITATION_STATUSES).nullable(),
  locked: z.boolean(),
  lastLoginAt: z.coerce.date().nullable(),
  joinedAt: z.coerce.date(),
  projects: z.array(employeeProjectSchema),
});
export type Employee = z.infer<typeof employeeSchema>;

export const employeePageSchema = z.object({
  items: z.array(employeeSchema),
  total: z.number().int(),
  page: z.number().int(),
  pageSize: z.number().int(),
});
export type EmployeePage = z.infer<typeof employeePageSchema>;

export const employeeListQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  status: z.enum(EMPLOYEE_STATUSES).optional(),
  roleId: z.string().uuid().optional(),
  projectId: z.string().uuid().optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(DIRECTORY_MAX_PAGE_SIZE).default(DIRECTORY_PAGE_SIZE),
});
export type EmployeeListQuery = z.input<typeof employeeListQuerySchema>;

const employeeDetailsSchema = z.object({
  employeeId: optionalField,
  department: optionalField,
  designation: optionalField,
});

export const createEmployeeSchema = employeeDetailsSchema.extend({
  email: emailSchema,
  firstName: personNameSchema,
  lastName: personNameSchema,
  password: passwordSchema,
  orgRoleId: z.string().uuid(),
  projects: assignmentListSchema.default([]),
});
export type CreateEmployeeInput = z.input<typeof createEmployeeSchema>;

export const updateEmployeeSchema = employeeDetailsSchema
  .extend({
    firstName: personNameSchema,
    lastName: personNameSchema,
    orgRoleId: z.string().uuid(),
  })
  .partial();
export type UpdateEmployeeInput = z.input<typeof updateEmployeeSchema>;

export const assignProjectsSchema = z.object({ assignments: assignmentListSchema.refine((items) => items.length > 0, 'Pick at least one project') });
export type AssignProjectsInput = z.input<typeof assignProjectsSchema>;

export const projectPermissionSetSchema = z.object({
  projectId: z.string().uuid(),
  projectName: z.string(),
  role: roleRefSchema.nullable(),
  viaOrganization: z.boolean(),
  permissions: z.array(z.string()),
});
export type ProjectPermissionSet = z.infer<typeof projectPermissionSetSchema>;

export const effectiveAccessSchema = z.object({
  userId: z.string().uuid(),
  status: z.enum(EMPLOYEE_STATUSES),
  orgRole: roleRefSchema,
  organization: z.array(z.string()),
  projects: z.array(projectPermissionSetSchema),
});
export type EffectiveAccess = z.infer<typeof effectiveAccessSchema>;

export const accessCheckQuerySchema = z.object({
  userId: z.string().uuid(),
  permission: z.string().min(1),
  projectId: z.string().uuid().optional(),
});
export type AccessCheckQuery = z.input<typeof accessCheckQuerySchema>;

export const accessCheckResultSchema = z.object({
  allowed: z.boolean(),
  reason: z.string(),
});
export type AccessCheckResult = z.infer<typeof accessCheckResultSchema>;

export const invitationSchema = z.object({
  id: z.string().uuid(),
  email: z.string(),
  firstName: z.string().nullable(),
  lastName: z.string().nullable(),
  orgRole: roleRefSchema,
  projects: z.array(
    z.object({
      projectId: z.string().uuid(),
      projectName: z.string(),
      role: roleRefSchema,
    }),
  ),
  status: z.enum(INVITATION_STATUSES),
  invitedBy: personRefSchema.nullable(),
  expiresAt: z.coerce.date(),
  acceptedAt: z.coerce.date().nullable(),
  revokedAt: z.coerce.date().nullable(),
  lastSentAt: z.coerce.date().nullable(),
  sendCount: z.number().int(),
  lastDelivery: z
    .object({
      status: z.enum(EMAIL_DELIVERY_STATUSES),
      error: z.string().nullable(),
      at: z.coerce.date(),
    })
    .nullable(),
  createdAt: z.coerce.date(),
});
export type Invitation = z.infer<typeof invitationSchema>;

export const invitationListQuerySchema = z.object({
  status: z.enum(INVITATION_STATUSES).optional(),
  search: z.string().trim().max(120).optional(),
});
export type InvitationListQuery = z.input<typeof invitationListQuerySchema>;

export const createInvitationSchema = employeeDetailsSchema.extend({
  email: emailSchema,
  firstName: personNameSchema.optional(),
  lastName: personNameSchema.optional(),
  orgRoleId: z.string().uuid(),
  projects: assignmentListSchema.default([]),
});
export type CreateInvitationInput = z.input<typeof createInvitationSchema>;

/** The result says whether the email went out; the invitation is saved either way. */
export const invitationSendResultSchema = z.object({
  invitation: invitationSchema,
  delivered: z.boolean(),
  deliveryError: z.string().nullable(),
});
export type InvitationSendResult = z.infer<typeof invitationSendResultSchema>;

const tokenSchema = z.string().trim().min(INVITATION_TOKEN_MIN_LENGTH).max(200);

export const invitationTokenSchema = z.object({ token: tokenSchema });
export type InvitationTokenInput = z.input<typeof invitationTokenSchema>;

export const invitationPreviewSchema = z.object({
  organizationName: z.string(),
  inviterName: z.string().nullable(),
  email: z.string(),
  firstName: z.string().nullable(),
  lastName: z.string().nullable(),
  roleName: z.string(),
  projects: z.array(z.object({ name: z.string(), roleName: z.string() })),
  expiresAt: z.coerce.date(),
});
export type InvitationPreview = z.infer<typeof invitationPreviewSchema>;

export const acceptInvitationSchema = z.object({
  token: tokenSchema,
  firstName: personNameSchema,
  lastName: personNameSchema,
  password: passwordSchema,
});
export type AcceptInvitationInput = z.input<typeof acceptInvitationSchema>;

export const emailSettingsSchema = z.object({
  configured: z.boolean(),
  host: z.string().nullable(),
  port: z.number().int().nullable(),
  security: z.enum(SMTP_SECURITY_MODES).nullable(),
  username: z.string().nullable(),
  fromEmail: z.string().nullable(),
  fromName: z.string().nullable(),
  hasPassword: z.boolean(),
  lastTestAt: z.coerce.date().nullable(),
  lastTestStatus: z.enum(EMAIL_DELIVERY_STATUSES).nullable(),
  lastTestError: z.string().nullable(),
  updatedAt: z.coerce.date().nullable(),
});
export type EmailSettings = z.infer<typeof emailSettingsSchema>;

export const emailSettingsInputSchema = z.object({
  host: z
    .string()
    .trim()
    .min(1, 'Host is required')
    .max(253)
    .regex(/^[a-zA-Z0-9.-]+$/, 'Enter a host name such as smtp.gmail.com'),
  port: z.coerce.number().int().min(1).max(65535),
  security: z.enum(SMTP_SECURITY_MODES),
  username: z.string().trim().min(1, 'Username is required').max(254),
  /** Leave empty to keep the saved password. */
  password: z.string().max(256).optional(),
  fromEmail: emailSchema,
  fromName: z.string().trim().min(1, 'Sender name is required').max(120),
});
export type EmailSettingsInput = z.input<typeof emailSettingsInputSchema>;

export const emailTestInputSchema = z.object({ to: emailSchema });
export type EmailTestInput = z.input<typeof emailTestInputSchema>;

export const emailTestResultSchema = z.object({
  delivered: z.boolean(),
  error: z.string().nullable(),
});
export type EmailTestResult = z.infer<typeof emailTestResultSchema>;

export const emailDeliverySchema = z.object({
  id: z.string().uuid(),
  kind: z.string(),
  to: z.string(),
  subject: z.string(),
  status: z.enum(EMAIL_DELIVERY_STATUSES),
  error: z.string().nullable(),
  createdAt: z.coerce.date(),
});
export type EmailDelivery = z.infer<typeof emailDeliverySchema>;

export const projectStatusSchema = z.enum(PROJECT_STATUSES);

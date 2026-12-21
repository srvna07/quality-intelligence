import { z } from 'zod';
import {
  CREDENTIAL_MAX_LENGTH,
  ENVIRONMENT_NAMES,
  PROJECT_DESCRIPTION_MAX_LENGTH,
  PROJECT_DOMAIN_MAX_LENGTH,
  PROJECT_MESSAGES,
  PROJECT_NAME_MAX_LENGTH,
  URL_MAX_LENGTH,
} from '../tokens/projects';
import { USER_ROLES } from '../tokens/roles';

const DOMAIN_PATTERN = /^(?!-)[a-z0-9-]+(?:\.[a-z0-9-]+)+$/;

export const environmentNameSchema = z.enum(ENVIRONMENT_NAMES);

export const httpUrlSchema = z
  .string()
  .trim()
  .max(URL_MAX_LENGTH, PROJECT_MESSAGES.baseUrlInvalid)
  .url(PROJECT_MESSAGES.baseUrlInvalid)
  .refine((value) => /^https?:\/\//i.test(value), PROJECT_MESSAGES.baseUrlInvalid)
  .transform((value) => value.replace(/\/+$/, ''));

const optionalText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .transform((value) => value || null)
    .nullable()
    .optional();

export const normalizeDomain = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '');

export const projectDomainSchema = z
  .string()
  .transform(normalizeDomain)
  .refine(
    (value) =>
      value === '' || (value.length <= PROJECT_DOMAIN_MAX_LENGTH && DOMAIN_PATTERN.test(value)),
    PROJECT_MESSAGES.domainInvalid,
  )
  .transform((value) => value || null)
  .nullable()
  .optional();

export const projectInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, PROJECT_MESSAGES.nameRequired)
    .max(PROJECT_NAME_MAX_LENGTH, PROJECT_MESSAGES.nameTooLong),
  domain: projectDomainSchema,
  description: optionalText(PROJECT_DESCRIPTION_MAX_LENGTH, PROJECT_MESSAGES.descriptionTooLong),
});
export type ProjectInput = z.input<typeof projectInputSchema>;
export type ProjectData = z.output<typeof projectInputSchema>;

export const environmentInputSchema = z.object({
  name: environmentNameSchema,
  baseUrl: httpUrlSchema,
  testUsername: optionalText(CREDENTIAL_MAX_LENGTH, PROJECT_MESSAGES.credentialTooLong),
  testPassword: optionalText(CREDENTIAL_MAX_LENGTH, PROJECT_MESSAGES.credentialTooLong),
  clearTestPassword: z.boolean().optional(),
});
export type EnvironmentInput = z.input<typeof environmentInputSchema>;
export type EnvironmentData = z.output<typeof environmentInputSchema>;

export const projectCreateSchema = projectInputSchema.extend({
  environments: z
    .array(environmentInputSchema.omit({ clearTestPassword: true }))
    .min(1, PROJECT_MESSAGES.environmentsRequired)
    .max(ENVIRONMENT_NAMES.length)
    .refine(
      (environments) => new Set(environments.map(({ name }) => name)).size === environments.length,
      PROJECT_MESSAGES.environmentExists,
    ),
});
export type ProjectCreateInput = z.input<typeof projectCreateSchema>;
export type ProjectCreateData = z.output<typeof projectCreateSchema>;

export const environmentSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  name: environmentNameSchema,
  baseUrl: z.string(),
  testUsername: z.string().nullable(),
  hasTestPassword: z.boolean(),
});
export type Environment = z.infer<typeof environmentSchema>;

export const projectSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  slug: z.string(),
  domain: z.string().nullable(),
  description: z.string().nullable(),
  environments: z.array(environmentSchema),
});
export type Project = z.infer<typeof projectSchema>;

export const projectListSchema = z.array(projectSchema);

export const projectContextSchema = z.object({
  projectId: z.string().uuid().nullable(),
  environmentId: z.string().uuid().nullable(),
});
export type ProjectContextSelection = z.infer<typeof projectContextSchema>;

export const projectMemberSchema = z.object({
  userId: z.string().uuid(),
  email: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  role: z.enum(USER_ROLES),
  active: z.boolean(),
  addedAt: z.coerce.date(),
});
export type ProjectMember = z.infer<typeof projectMemberSchema>;

export const addProjectMemberInputSchema = z.object({ userId: z.string().uuid() });
export type AddProjectMemberInput = z.infer<typeof addProjectMemberInputSchema>;

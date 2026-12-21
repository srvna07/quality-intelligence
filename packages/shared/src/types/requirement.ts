import { z } from 'zod';
import {
  AZURE_IMPORT_MAX_ITEMS,
  AZURE_PAT_MAX_LENGTH,
  AZURE_PROJECT_MAX_LENGTH,
  AZURE_WIQL_MAX_LENGTH,
  REQUIREMENT_MAX_TAGS,
  REQUIREMENT_MESSAGES,
  REQUIREMENT_PRIORITIES,
  REQUIREMENT_SEARCH_MAX_LENGTH,
  REQUIREMENT_SOURCES,
  REQUIREMENT_TAG_MAX_LENGTH,
  REQUIREMENT_TEXT_MAX_LENGTH,
  REQUIREMENT_TITLE_MAX_LENGTH,
} from '../tokens/requirements';

const AZURE_ORG_URL_PATTERN =
  /^https:\/\/(dev\.azure\.com\/[A-Za-z0-9][A-Za-z0-9-]*|[A-Za-z0-9][A-Za-z0-9-]*\.visualstudio\.com)$/;

export const requirementPrioritySchema = z.enum(REQUIREMENT_PRIORITIES);
export const requirementSourceSchema = z.enum(REQUIREMENT_SOURCES);

const longText = z
  .string()
  .trim()
  .max(REQUIREMENT_TEXT_MAX_LENGTH, REQUIREMENT_MESSAGES.textTooLong);

export const requirementInputSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, REQUIREMENT_MESSAGES.titleRequired)
    .max(REQUIREMENT_TITLE_MAX_LENGTH, REQUIREMENT_MESSAGES.titleTooLong),
  description: longText,
  acceptanceCriteria: longText,
  priority: requirementPrioritySchema,
  tags: z
    .array(
      z.string().trim().min(1).max(REQUIREMENT_TAG_MAX_LENGTH, REQUIREMENT_MESSAGES.tagTooLong),
    )
    .max(REQUIREMENT_MAX_TAGS, REQUIREMENT_MESSAGES.tooManyTags)
    .transform((tags) => [...new Set(tags)]),
});
export type RequirementInput = z.input<typeof requirementInputSchema>;
export type RequirementData = z.output<typeof requirementInputSchema>;

export const requirementSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  title: z.string(),
  description: z.string(),
  acceptanceCriteria: z.string(),
  priority: requirementPrioritySchema,
  tags: z.array(z.string()),
  source: requirementSourceSchema,
  externalId: z.string().nullable(),
  externalUrl: z.string().nullable(),
  integrationId: z.string().uuid().nullable().optional(),
  workItemType: z.string().nullable().optional(),
  externalState: z.string().nullable().optional(),
  externalUpdatedAt: z.coerce.date().nullable().optional(),
  comments: z
    .array(
      z.object({ author: z.string(), body: z.string(), createdAt: z.coerce.date().nullable() }),
    )
    .optional(),
  relations: z
    .array(
      z.object({
        type: z.string(),
        externalId: z.string(),
        title: z.string().nullable(),
        url: z.string().nullable(),
      }),
    )
    .optional(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});
export type Requirement = z.infer<typeof requirementSchema>;
export type WorkItemComment = NonNullable<Requirement['comments']>[number];
export type WorkItemRelation = NonNullable<Requirement['relations']>[number];

export const requirementListSchema = z.array(requirementSchema);

export const requirementListQuerySchema = z.object({
  search: z.string().trim().max(REQUIREMENT_SEARCH_MAX_LENGTH).optional(),
  source: requirementSourceSchema.optional(),
  integrationId: z.string().uuid().optional(),
  workItemType: z.string().trim().max(100).optional(),
});
export type RequirementListQuery = z.infer<typeof requirementListQuerySchema>;

export const azureOrganizationUrlSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/\/+$/, ''))
  .refine((value) => AZURE_ORG_URL_PATTERN.test(value), REQUIREMENT_MESSAGES.azureUrlInvalid);

export const azureConnectionInputSchema = z.object({
  organizationUrl: azureOrganizationUrlSchema,
  azureProject: z
    .string()
    .trim()
    .min(1, REQUIREMENT_MESSAGES.azureProjectRequired)
    .max(AZURE_PROJECT_MAX_LENGTH),
  pat: z
    .string()
    .trim()
    .max(AZURE_PAT_MAX_LENGTH)
    .transform((value) => value || null)
    .nullable()
    .optional(),
});
export type AzureConnectionInput = z.input<typeof azureConnectionInputSchema>;
export type AzureConnectionData = z.output<typeof azureConnectionInputSchema>;

export const azureConnectionSchema = z
  .object({
    organizationUrl: z.string(),
    azureProject: z.string(),
    hasPat: z.boolean(),
  })
  .nullable();
export type AzureConnection = z.infer<typeof azureConnectionSchema>;

export const azureImportSchema = z.discriminatedUnion('mode', [
  z.object({
    mode: z.literal('ids'),
    ids: z
      .array(z.coerce.number().int().positive())
      .min(1, REQUIREMENT_MESSAGES.azureIdsRequired)
      .max(AZURE_IMPORT_MAX_ITEMS, REQUIREMENT_MESSAGES.azureTooManyIds),
  }),
  z.object({
    mode: z.literal('query'),
    wiql: z
      .string()
      .trim()
      .min(1, REQUIREMENT_MESSAGES.azureQueryRequired)
      .max(AZURE_WIQL_MAX_LENGTH),
  }),
]);
export type AzureImportInput = z.infer<typeof azureImportSchema>;

export const azureImportResultSchema = z.object({
  created: z.number().int(),
  updated: z.number().int(),
  skipped: z.number().int(),
  requirements: requirementListSchema,
});
export type AzureImportResult = z.infer<typeof azureImportResultSchema>;

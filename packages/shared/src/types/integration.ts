import { z } from 'zod';
import {
  AZURE_WORK_ITEM_TYPES,
  GITHUB_ISSUE_STATES,
  GITHUB_NAME_PATTERN,
  INTEGRATION_NAME_MAX_LENGTH,
  INTEGRATION_PROVIDERS,
  INTEGRATION_STATUSES,
  INTEGRATION_SYNC_DEFAULT_ITEMS,
  INTEGRATION_SYNC_MAX_ITEMS,
  INTEGRATION_TOKEN_MAX_LENGTH,
} from '../tokens/integrations';
import { AZURE_PROJECT_MAX_LENGTH } from '../tokens/requirements';
import { REQUIREMENT_PRIORITIES } from '../tokens/requirements';
import { HEALING_CONFIDENCE } from '../tokens/test-design';
import { azureOrganizationUrlSchema } from './requirement';

const token = z.string().trim().min(1).max(INTEGRATION_TOKEN_MAX_LENGTH);
const optionalToken = z
  .string()
  .trim()
  .max(INTEGRATION_TOKEN_MAX_LENGTH)
  .optional()
  .transform((value) => value || undefined);
const githubName = z.string().trim().regex(GITHUB_NAME_PATTERN, 'Use a valid GitHub name');
const labelList = z.array(z.string().trim().min(1).max(50)).max(20);

export const githubConfigSchema = z.object({
  owner: githubName,
  repo: githubName,
  /** Labels added to issues raised as bugs. */
  bugLabels: labelList.default(['bug']),
  /** Only sync issues that have one of these labels; empty means all issues. */
  syncLabels: labelList.default([]),
});
export type GithubConfig = z.infer<typeof githubConfigSchema>;

export const azureConfigSchema = z.object({
  organizationUrl: azureOrganizationUrlSchema,
  azureProject: z.string().trim().min(1).max(AZURE_PROJECT_MAX_LENGTH),
  workItemTypes: z
    .array(z.enum(AZURE_WORK_ITEM_TYPES))
    .min(1)
    .default(['Epic', 'Feature', 'User Story', 'Product Backlog Item', 'Task', 'Bug']),
  /** Optional area path to limit sync and new bugs to one team. */
  areaPath: z.string().trim().max(400).optional(),
});
export type AzureConfig = z.infer<typeof azureConfigSchema>;

export const integrationConfigInputSchema = z.discriminatedUnion('provider', [
  z.object({ provider: z.literal('github'), config: githubConfigSchema }),
  z.object({ provider: z.literal('azure_devops'), config: azureConfigSchema }),
]);

const nameSchema = z.string().trim().min(1).max(INTEGRATION_NAME_MAX_LENGTH).optional();

export const createIntegrationInputSchema = z.discriminatedUnion('provider', [
  z.object({
    provider: z.literal('github'),
    name: nameSchema,
    config: githubConfigSchema,
    token,
  }),
  z.object({
    provider: z.literal('azure_devops'),
    name: nameSchema,
    config: azureConfigSchema,
    token,
  }),
]);
export type CreateIntegrationInput = z.input<typeof createIntegrationInputSchema>;

/** Settings can change; a new token replaces the stored one only when given. */
export const updateIntegrationInputSchema = z.object({
  name: nameSchema,
  config: z.record(z.string(), z.unknown()).optional(),
  token: optionalToken,
});
export type UpdateIntegrationInput = z.input<typeof updateIntegrationInputSchema>;

export const reconnectInputSchema = z.object({ token });
export type ReconnectInput = z.infer<typeof reconnectInputSchema>;

/** Test credentials before saving; for an existing integration the token may be omitted. */
export const testDraftInputSchema = z.discriminatedUnion('provider', [
  z.object({ provider: z.literal('github'), config: githubConfigSchema, token }),
  z.object({ provider: z.literal('azure_devops'), config: azureConfigSchema, token }),
]);
export type TestDraftInput = z.input<typeof testDraftInputSchema>;

/** Lists the repositories or projects a token can see, to pick from in the UI. */
export const containersInputSchema = z.discriminatedUnion('provider', [
  z.object({ provider: z.literal('github'), token }),
  z.object({
    provider: z.literal('azure_devops'),
    token,
    organizationUrl: azureOrganizationUrlSchema,
  }),
]);
export type ContainersInput = z.input<typeof containersInputSchema>;

export const remoteContainerSchema = z.object({
  key: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  url: z.string().nullable(),
});
export type RemoteContainer = z.infer<typeof remoteContainerSchema>;

export const connectionTestResultSchema = z.object({
  ok: z.boolean(),
  accountName: z.string().nullable(),
  message: z.string(),
  permissions: z.array(z.string()),
});
export type ConnectionTestResult = z.infer<typeof connectionTestResultSchema>;

export const integrationSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  provider: z.enum(INTEGRATION_PROVIDERS),
  name: z.string(),
  config: z.record(z.string(), z.unknown()),
  externalKey: z.string(),
  hasToken: z.boolean(),
  status: z.enum(INTEGRATION_STATUSES),
  statusMessage: z.string().nullable(),
  accountName: z.string().nullable(),
  lastCheckedAt: z.coerce.date().nullable(),
  lastSyncedAt: z.coerce.date().nullable(),
  lastSyncSummary: z
    .object({
      fetched: z.number().int(),
      created: z.number().int(),
      updated: z.number().int(),
      skipped: z.number().int(),
      truncated: z.boolean(),
    })
    .nullable(),
  workItemCount: z.number().int().nonnegative(),
  webUrl: z.string().nullable(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});
export type Integration = z.infer<typeof integrationSchema>;

export const syncInputSchema = z.object({
  /** GitHub: open, closed or all. Azure: ignored (use states). */
  state: z.enum(GITHUB_ISSUE_STATES).default('open'),
  /** Only items changed since this date. */
  since: z.coerce.date().optional(),
  /** Azure DevOps: limit to these types; defaults to the integration's types. */
  workItemTypes: z.array(z.enum(AZURE_WORK_ITEM_TYPES)).optional(),
  /** Explicit ids or numbers to fetch instead of a query. */
  ids: z.array(z.coerce.number().int().positive()).max(INTEGRATION_SYNC_MAX_ITEMS).optional(),
  includeComments: z.boolean().default(true),
  maxItems: z
    .number()
    .int()
    .positive()
    .max(INTEGRATION_SYNC_MAX_ITEMS)
    .default(INTEGRATION_SYNC_DEFAULT_ITEMS),
});
export type SyncInput = z.input<typeof syncInputSchema>;

export const syncResultSchema = z.object({
  fetched: z.number().int(),
  created: z.number().int(),
  updated: z.number().int(),
  skipped: z.number().int(),
  truncated: z.boolean(),
});
export type SyncResult = z.infer<typeof syncResultSchema>;

// ---------------------------------------------------------------- work item assessment (AI)

export const workItemAssessmentOutputSchema = z.object({
  summary: z.string().trim().min(1).max(4000),
  riskLevel: z.enum(REQUIREMENT_PRIORITIES),
  riskFactors: z.array(z.string().trim().min(1).max(1000)).max(20),
  acceptanceCriteria: z.object({
    present: z.boolean(),
    testable: z.boolean(),
    issues: z.array(z.string().trim().min(1).max(1000)).max(20),
    suggestedCriteria: z.array(z.string().trim().min(1).max(1000)).max(20),
  }),
  defectSignals: z.array(z.string().trim().min(1).max(1000)).max(20),
  rootCauseHypotheses: z.array(z.string().trim().min(1).max(1000)).max(10),
  recommendations: z.array(z.string().trim().min(1).max(1000)).min(1).max(10),
});
export type WorkItemAssessmentOutput = z.infer<typeof workItemAssessmentOutputSchema>;

export const workItemAssessmentSchema = z.object({
  id: z.string().uuid(),
  requirementId: z.string().uuid(),
  riskLevel: z.enum(REQUIREMENT_PRIORITIES),
  content: workItemAssessmentOutputSchema,
  createdAt: z.coerce.date(),
});
export type WorkItemAssessment = z.infer<typeof workItemAssessmentSchema>;

export const latestAssessmentResponseSchema = z.object({
  assessment: workItemAssessmentSchema.nullable(),
});
export type LatestAssessmentResponse = z.infer<typeof latestAssessmentResponseSchema>;

// ---------------------------------------------------------------- duplicates and raising bugs

export const duplicateCheckOutputSchema = z.object({
  candidates: z
    .array(
      z.object({
        key: z.string().min(1).max(200),
        similarity: z.number().int().min(0).max(100),
        confidence: z.enum(HEALING_CONFIDENCE),
        reason: z.string().trim().min(1).max(1000),
      }),
    )
    .max(20),
  isLikelyDuplicate: z.boolean(),
  summary: z.string().trim().min(1).max(2000),
});
export type DuplicateCheckOutput = z.infer<typeof duplicateCheckOutputSchema>;

export const duplicateCandidateSchema = z.object({
  key: z.string(),
  source: z.enum(['remote', 'local']),
  title: z.string(),
  url: z.string().nullable(),
  state: z.string().nullable(),
  similarity: z.number().int().min(0).max(100),
  confidence: z.enum(HEALING_CONFIDENCE),
  reason: z.string(),
});
export type DuplicateCandidate = z.infer<typeof duplicateCandidateSchema>;

export const duplicateReportSchema = z.object({
  integrationId: z.string().uuid().nullable(),
  isLikelyDuplicate: z.boolean(),
  summary: z.string(),
  candidates: z.array(duplicateCandidateSchema),
  searched: z.number().int().nonnegative(),
});
export type DuplicateReport = z.infer<typeof duplicateReportSchema>;

export const raiseDefectInputSchema = z.object({
  /** Defaults to the integration the defect's requirement came from. */
  integrationId: z.string().uuid().optional(),
});
export type RaiseDefectInput = z.input<typeof raiseDefectInputSchema>;

export const linkDefectInputSchema = z.object({
  integrationId: z.string().uuid(),
  /** The existing issue number or work item id to link instead of raising a new bug. */
  externalNumber: z.coerce.number().int().positive(),
});
export type LinkDefectInput = z.input<typeof linkDefectInputSchema>;

import { z } from 'zod';
import { REQUIREMENT_PRIORITIES } from '../tokens/requirements';
import {
  AI_OUTPUT_SCHEMA_NAMES,
  SKILL_AGENTS,
  SKILL_CHANGE_NOTE_MAX_LENGTH,
  SKILL_CONTENT_MAX_LENGTH,
  SKILL_DOMAINS,
  SKILL_EXECUTION_ROLES,
  SKILL_EXECUTION_STATUSES,
  SKILL_KINDS,
  SKILL_MESSAGES,
  SKILL_ROUTING,
  SKILL_SCOPES,
  SKILL_SECURITY_SEVERITIES,
  SKILL_STAGES,
  SKILL_TOOL_STATUSES,
  SKILL_TOOLS,
  SKILL_VERSION_STATUSES,
} from '../tokens/skills';

export const skillKindSchema = z.enum(SKILL_KINDS);
export const skillDomainSchema = z.enum(SKILL_DOMAINS);
export const skillStageSchema = z.enum(SKILL_STAGES);
export const skillAgentSchema = z.enum(SKILL_AGENTS);
export const skillToolSchema = z.enum(SKILL_TOOLS);
export const skillScopeSchema = z.enum(SKILL_SCOPES);
export const skillVersionStatusSchema = z.enum(SKILL_VERSION_STATUSES);

/** YAML reads bare numbers (a trigger such as 429) as numbers; keep them as text. */
const listItem = z.preprocess(
  (value) => (typeof value === 'number' ? String(value) : value),
  z.string().trim().min(1).max(200),
);
const shortList = (max: number) => z.array(listItem).max(max);

/** A sample requirement the router should match to this skill, used to evaluate routing. */
export const skillEvaluationCaseSchema = z.object({
  stage: skillStageSchema,
  input: z.string().trim().min(1).max(2000),
});
export type SkillEvaluationCase = z.infer<typeof skillEvaluationCaseSchema>;

/**
 * The YAML frontmatter at the top of a SKILL.md file. name and description are required;
 * everything else describes where the skill applies so the router can find it.
 */
export const skillFrontmatterSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(600),
  outputSchema: z.enum(AI_OUTPUT_SCHEMA_NAMES).optional(),
  domain: skillDomainSchema.optional(),
  category: z.string().trim().min(1).max(80).optional(),
  stages: z.array(skillStageSchema).max(SKILL_STAGES.length).optional(),
  keywords: shortList(60).optional(),
  triggers: shortList(60).optional(),
  tags: shortList(30).optional(),
  priorities: z.array(z.enum(REQUIREMENT_PRIORITIES)).optional(),
  dependsOn: shortList(10).optional(),
  tools: z.array(skillToolSchema).max(SKILL_TOOLS.length).optional(),
  standards: shortList(20).optional(),
  inputs: shortList(20).optional(),
  evaluation: z.array(skillEvaluationCaseSchema).max(10).optional(),
});
export type SkillFrontmatter = z.infer<typeof skillFrontmatterSchema>;

export const skillVersionSchema = z.object({
  id: z.string().uuid(),
  skillId: z.string().uuid(),
  version: z.number().int().positive(),
  content: z.string(),
  outputSchema: z.enum(AI_OUTPUT_SCHEMA_NAMES).nullable(),
  changeNote: z.string().nullable(),
  status: skillVersionStatusSchema,
  createdByName: z.string().nullable(),
  reviewedByName: z.string().nullable(),
  reviewedAt: z.coerce.date().nullable(),
  reviewNote: z.string().nullable(),
  createdAt: z.coerce.date(),
});
export type SkillVersion = z.infer<typeof skillVersionSchema>;

export const skillUsageStatsSchema = z.object({
  executions: z.number().int().nonnegative(),
  succeeded: z.number().int().nonnegative(),
  failed: z.number().int().nonnegative(),
  lastUsedAt: z.coerce.date().nullable(),
});
export type SkillUsageStats = z.infer<typeof skillUsageStatsSchema>;

export const skillSummarySchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  kind: skillKindSchema,
  name: z.string(),
  description: z.string(),
  isActive: z.boolean(),
  activeVersion: z.number().int().positive().nullable(),
  latestVersion: z.number().int().positive(),
  updatedAt: z.coerce.date(),
  domain: skillDomainSchema.nullable(),
  category: z.string().nullable(),
  scope: skillScopeSchema,
  projectId: z.string().uuid().nullable(),
  isProtected: z.boolean(),
  stages: z.array(skillStageSchema),
  agents: z.array(skillAgentSchema),
  tools: z.array(skillToolSchema),
  pendingReview: z.boolean(),
  qualityScore: z.number().int().min(0).max(100),
  usage: skillUsageStatsSchema,
});
export type SkillSummary = z.infer<typeof skillSummarySchema>;

export const skillListSchema = z.array(skillSummarySchema);

export const skillToolAvailabilitySchema = z.object({
  id: skillToolSchema,
  name: z.string(),
  status: z.enum(SKILL_TOOL_STATUSES),
  detail: z.string(),
});
export type SkillToolAvailability = z.infer<typeof skillToolAvailabilitySchema>;
export const skillToolListSchema = z.array(skillToolAvailabilitySchema);

export const skillReferenceSchema = z.object({
  slug: z.string(),
  name: z.string().nullable(),
  id: z.string().uuid().nullable(),
  available: z.boolean(),
});
export type SkillReference = z.infer<typeof skillReferenceSchema>;

export const skillDetailSchema = skillSummarySchema.extend({
  activeVersionId: z.string().uuid().nullable(),
  content: z.string(),
  keywords: z.array(z.string()),
  standards: z.array(z.string()),
  inputs: z.array(z.string()),
  dependsOn: z.array(skillReferenceSchema),
  usedBy: z.array(skillReferenceSchema),
  toolAvailability: z.array(skillToolAvailabilitySchema),
});
export type SkillDetail = z.infer<typeof skillDetailSchema>;

export const skillVersionListSchema = z.array(skillVersionSchema);

const contentField = z
  .string()
  .trim()
  .min(1, SKILL_MESSAGES.contentRequired)
  .max(SKILL_CONTENT_MAX_LENGTH, SKILL_MESSAGES.contentTooLong);

const changeNoteField = z
  .string()
  .trim()
  .max(SKILL_CHANGE_NOTE_MAX_LENGTH, SKILL_MESSAGES.changeNoteTooLong)
  .transform((value) => value || null)
  .nullable()
  .optional();

export const skillVersionInputSchema = z.object({
  content: contentField,
  changeNote: changeNoteField,
});
export type SkillVersionInput = z.input<typeof skillVersionInputSchema>;
export type SkillVersionData = z.output<typeof skillVersionInputSchema>;

export const skillCreateInputSchema = z.object({
  content: contentField,
  scope: skillScopeSchema,
  changeNote: changeNoteField,
});
export type SkillCreateInput = z.input<typeof skillCreateInputSchema>;
export type SkillCreateData = z.output<typeof skillCreateInputSchema>;

export const skillRollbackSchema = z.object({
  versionId: z.string().uuid(),
});
export type SkillRollbackInput = z.infer<typeof skillRollbackSchema>;

export const skillReviewInputSchema = z.object({
  note: z
    .string()
    .trim()
    .max(SKILL_CHANGE_NOTE_MAX_LENGTH)
    .transform((value) => value || null)
    .nullable()
    .optional(),
});
export type SkillReviewInput = z.input<typeof skillReviewInputSchema>;

export const skillRouteRequestSchema = z.object({
  stage: skillStageSchema,
  text: z.string().trim().min(1).max(SKILL_ROUTING.previewTextMaxLength),
  tags: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
  priority: z.enum(REQUIREMENT_PRIORITIES).optional(),
});
export type SkillRouteRequest = z.input<typeof skillRouteRequestSchema>;

export const routedSkillSchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  name: z.string(),
  domain: skillDomainSchema.nullable(),
  score: z.number(),
  reasons: z.array(z.string()),
  requiredBy: z.string().nullable(),
  tools: z.array(skillToolAvailabilitySchema),
});
export type RoutedSkill = z.infer<typeof routedSkillSchema>;

export const skillRouteResultSchema = z.object({
  stage: skillStageSchema,
  agent: skillAgentSchema,
  considered: z.number().int().nonnegative(),
  selected: z.array(routedSkillSchema),
  promptChars: z.number().int().nonnegative(),
});
export type SkillRouteResult = z.infer<typeof skillRouteResultSchema>;

export const skillSecurityFindingSchema = z.object({
  severity: z.enum(SKILL_SECURITY_SEVERITIES),
  rule: z.string(),
  message: z.string(),
});
export type SkillSecurityFinding = z.infer<typeof skillSecurityFindingSchema>;

export const skillEvaluationResultSchema = z.object({
  stage: skillStageSchema,
  input: z.string(),
  selected: z.boolean(),
  rank: z.number().int().positive().nullable(),
});
export type SkillEvaluationResult = z.infer<typeof skillEvaluationResultSchema>;

export const skillQualitySchema = z.object({
  skillId: z.string().uuid(),
  score: z.number().int().min(0).max(100),
  level: z.enum(['ready', 'review', 'incomplete']),
  sections: z.array(z.object({ name: z.string(), present: z.boolean() })),
  issues: z.array(z.string()),
  findings: z.array(skillSecurityFindingSchema),
  evaluations: z.array(skillEvaluationResultSchema),
});
export type SkillQuality = z.infer<typeof skillQualitySchema>;

export const skillLibraryEvaluationSchema = z.object({
  skills: z.number().int().nonnegative(),
  cases: z.number().int().nonnegative(),
  passed: z.number().int().nonnegative(),
  averageQuality: z.number(),
  failures: z.array(
    z.object({
      skillId: z.string().uuid(),
      name: z.string(),
      stage: skillStageSchema,
      input: z.string(),
    }),
  ),
});
export type SkillLibraryEvaluation = z.infer<typeof skillLibraryEvaluationSchema>;

export const skillExecutionSchema = z.object({
  id: z.string().uuid(),
  skillId: z.string().uuid(),
  version: z.number().int().positive().nullable(),
  stage: skillStageSchema,
  role: z.enum(SKILL_EXECUTION_ROLES),
  status: z.enum(SKILL_EXECUTION_STATUSES),
  score: z.number().nullable(),
  reasons: z.array(z.string()),
  aiJobId: z.string().uuid().nullable(),
  projectId: z.string().uuid().nullable(),
  createdAt: z.coerce.date(),
});
export type SkillExecution = z.infer<typeof skillExecutionSchema>;

export const skillUsageSchema = z.object({
  stats: skillUsageStatsSchema,
  recent: z.array(skillExecutionSchema),
});
export type SkillUsage = z.infer<typeof skillUsageSchema>;

const namedCount = z.object({ id: z.string().uuid(), name: z.string(), count: z.number().int() });

export const skillDashboardSchema = z.object({
  total: z.number().int().nonnegative(),
  active: z.number().int().nonnegative(),
  inactive: z.number().int().nonnegative(),
  byKind: z.array(z.object({ kind: skillKindSchema, count: z.number().int() })),
  byDomain: z.array(z.object({ domain: skillDomainSchema, count: z.number().int() })),
  executions30d: z.number().int().nonnegative(),
  successRate: z.number().nullable(),
  topUsed: z.array(namedCount),
  recentlyUpdated: z.array(
    z.object({ id: z.string().uuid(), name: z.string(), updatedAt: z.coerce.date() }),
  ),
  needsReview: z.array(z.object({ id: z.string().uuid(), name: z.string(), reason: z.string() })),
});
export type SkillDashboard = z.infer<typeof skillDashboardSchema>;

export const skillExportSchema = z.object({
  exportedAt: z.coerce.date(),
  skills: z.array(z.object({ slug: z.string(), kind: skillKindSchema, content: z.string() })),
});
export type SkillExport = z.infer<typeof skillExportSchema>;

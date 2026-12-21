import { z } from 'zod';
import { AI_JOB_KINDS, AI_JOB_PAGE_SIZE, AI_JOB_STATUSES } from '../tokens/ai-jobs';

export const aiJobErrorSchema = z.object({
  status: z.number().int(),
  message: z.string(),
});
export type AiJobError = z.infer<typeof aiJobErrorSchema>;

export const aiJobSchema = z.object({
  id: z.string().uuid(),
  kind: z.enum(AI_JOB_KINDS),
  status: z.enum(AI_JOB_STATUSES),
  result: z.unknown().nullable(),
  error: aiJobErrorSchema.nullable(),
  createdAt: z.coerce.date(),
  finishedAt: z.coerce.date().nullable(),
  subjectId: z.string().nullable().optional(),
  model: z.string().nullable().optional(),
  llmCalls: z.number().int().nonnegative().optional(),
  promptTokens: z.number().int().nonnegative().optional(),
  completionTokens: z.number().int().nonnegative().optional(),
  durationMs: z.number().int().nonnegative().nullable().optional(),
  createdByEmail: z.string().nullable().optional(),
});
export type AiJob = z.infer<typeof aiJobSchema>;

export const aiJobSummarySchema = aiJobSchema.omit({ result: true });
export type AiJobSummary = z.infer<typeof aiJobSummarySchema>;

export const aiJobPageSchema = z.object({
  items: z.array(aiJobSummarySchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
  totals: z.object({
    jobs: z.number().int().nonnegative(),
    failed: z.number().int().nonnegative(),
    llmCalls: z.number().int().nonnegative(),
    promptTokens: z.number().int().nonnegative(),
    completionTokens: z.number().int().nonnegative(),
  }),
});
export type AiJobPage = z.infer<typeof aiJobPageSchema>;

export const aiJobListQuerySchema = z.object({
  kind: z.enum(AI_JOB_KINDS).optional(),
  status: z.enum(AI_JOB_STATUSES).optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(AI_JOB_PAGE_SIZE),
});
export type AiJobListQuery = z.input<typeof aiJobListQuerySchema>;

export const aiStatusSchema = z.object({
  configured: z.boolean(),
  gateway: z.enum(['reachable', 'unreachable', 'not_configured']),
  model: z.string(),
  models: z.array(z.string()),
  checkedAt: z.coerce.date(),
});
export type AiStatus = z.infer<typeof aiStatusSchema>;

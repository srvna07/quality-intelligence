import { z } from 'zod';
import { AI_JOB_KINDS, AI_JOB_STATUSES } from '../tokens/ai-jobs';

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
});
export type AiJob = z.infer<typeof aiJobSchema>;

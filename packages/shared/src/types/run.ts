import { z } from 'zod';
import {
  ARTIFACT_KINDS,
  RUN_HISTORY_PAGE_SIZE,
  RUN_SORT_FIELDS,
  RUN_STATUSES,
  SORT_ORDERS,
} from '../tokens/runs';

export const runStatusSchema = z.enum(RUN_STATUSES);
export const artifactKindSchema = z.enum(ARTIFACT_KINDS);

export const runArtifactSchema = z.object({
  kind: artifactKindSchema,
  name: z.string().regex(/^[A-Za-z0-9._-]+$/),
});
export type RunArtifact = z.infer<typeof runArtifactSchema>;

export const runFailureSchema = z.object({
  test: z.string(),
  message: z.string(),
  traceback: z.string(),
});
export type RunFailure = z.infer<typeof runFailureSchema>;

export const runStepSchema = z.object({
  title: z.string(),
  status: z.enum(['passed', 'failed']),
  durationMs: z.number().nonnegative(),
  /** Why a failed step failed, in one or two lines, so nobody has to read a traceback. */
  error: z.string().optional(),
});
export type RunStep = z.infer<typeof runStepSchema>;

export const testRunSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  environmentId: z.string().uuid(),
  environmentName: z.string(),
  scriptId: z.string().uuid(),
  scriptFileName: z.string(),
  scriptVersion: z.number().int().positive(),
  testCaseTitle: z.string(),
  status: runStatusSchema,
  startedAt: z.coerce.date().nullable(),
  finishedAt: z.coerce.date().nullable(),
  durationMs: z.number().int().nullable(),
  errorMessage: z.string().nullable(),
  failure: runFailureSchema.nullable(),
  artifacts: z.array(runArtifactSchema),
  createdAt: z.coerce.date(),
});
export type TestRun = z.infer<typeof testRunSchema>;

export const testRunDetailSchema = testRunSchema.extend({
  logs: z.string(),
  steps: z.array(runStepSchema),
});
export type TestRunDetail = z.infer<typeof testRunDetailSchema>;

export const testRunPageSchema = z.object({
  items: z.array(testRunSchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
});
export type TestRunPage = z.infer<typeof testRunPageSchema>;

export const createRunInputSchema = z.object({
  scriptId: z.string().uuid(),
});
export type CreateRunInput = z.infer<typeof createRunInputSchema>;

export const runListQuerySchema = z.object({
  scriptId: z.string().uuid().optional(),
  status: runStatusSchema.optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(RUN_HISTORY_PAGE_SIZE),
  sort: z.enum(RUN_SORT_FIELDS).default('createdAt'),
  order: z.enum(SORT_ORDERS).default('desc'),
});
export type RunListQuery = z.input<typeof runListQuerySchema>;

export const runEventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('status'), status: runStatusSchema }),
  z.object({ type: z.literal('log'), line: z.string() }),
  z.object({ type: z.literal('frame'), data: z.string() }),
  z.object({ type: z.literal('step'), step: runStepSchema }),
  z.object({ type: z.literal('artifact'), artifact: runArtifactSchema }),
  z.object({ type: z.literal('failure'), failure: runFailureSchema }),
  z.object({ type: z.literal('done'), status: runStatusSchema }),
]);
export type RunEvent = z.infer<typeof runEventSchema>;

export const runnerMessageSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('log'), line: z.string() }),
  z.object({ type: z.literal('frame'), data: z.string() }),
  z.object({ type: z.literal('step'), step: runStepSchema }),
  z.object({ type: z.literal('artifact'), artifact: runArtifactSchema }),
  z.object({ type: z.literal('failure'), failure: runFailureSchema }),
  z.object({ type: z.literal('result'), passed: z.boolean() }),
]);
export type RunnerMessage = z.infer<typeof runnerMessageSchema>;

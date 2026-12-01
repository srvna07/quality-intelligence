import { z } from 'zod';
import { testRunSchema } from './run';

export const pipelineCountsSchema = z.object({
  requirements: z.number().int().nonnegative(),
  scenarios: z.number().int().nonnegative(),
  approvedScenarios: z.number().int().nonnegative(),
  testCases: z.number().int().nonnegative(),
  approvedTestCases: z.number().int().nonnegative(),
  scripts: z.number().int().nonnegative(),
  runs: z.number().int().nonnegative(),
});
export type PipelineCounts = z.infer<typeof pipelineCountsSchema>;

export const failingScriptSchema = z.object({
  scriptId: z.string().uuid(),
  testCaseTitle: z.string(),
  runId: z.string().uuid(),
  failedAt: z.coerce.date(),
});
export type FailingScript = z.infer<typeof failingScriptSchema>;

export const runTrendPointSchema = z.object({
  date: z.string(),
  passed: z.number().int().nonnegative(),
  failed: z.number().int().nonnegative(),
});
export type RunTrendPoint = z.infer<typeof runTrendPointSchema>;

export const dashboardSummarySchema = z.object({
  counts: pipelineCountsSchema,
  coveragePercent: z.number().min(0).max(100).nullable(),
  passRatePercent: z.number().min(0).max(100).nullable(),
  flakyScripts: z.number().int().nonnegative(),
  recentRuns: z.array(testRunSchema),
  failing: z.array(failingScriptSchema),
  trend: z.array(runTrendPointSchema),
});
export type DashboardSummary = z.infer<typeof dashboardSummarySchema>;

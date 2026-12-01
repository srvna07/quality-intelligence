import { z } from 'zod';
import { CONTENT_ORIGINS, REVIEW_STATUSES } from '../tokens/test-design';
import {
  requirementAnalysisOutputSchema,
  scenarioDraftSchema,
  testCaseDraftSchema,
} from './ai-output';

export const reviewStatusSchema = z.enum(REVIEW_STATUSES);
export const contentOriginSchema = z.enum(CONTENT_ORIGINS);

const recordFields = {
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  status: reviewStatusSchema,
  origin: contentOriginSchema,
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
};

export const requirementAnalysisSchema = z.object({
  id: z.string().uuid(),
  requirementId: z.string().uuid(),
  content: requirementAnalysisOutputSchema,
  createdAt: z.coerce.date(),
});
export type RequirementAnalysis = z.infer<typeof requirementAnalysisSchema>;

export const latestAnalysisResponseSchema = z.object({
  analysis: requirementAnalysisSchema.nullable(),
});
export type LatestAnalysisResponse = z.infer<typeof latestAnalysisResponseSchema>;

export const testScenarioSchema = scenarioDraftSchema.extend({
  ...recordFields,
  requirementId: z.string().uuid(),
  testCaseCount: z.number().int().nonnegative(),
});
export type TestScenario = z.infer<typeof testScenarioSchema>;
export const testScenarioListSchema = z.array(testScenarioSchema);

export const testScenarioInputSchema = scenarioDraftSchema;
export type TestScenarioInput = z.infer<typeof testScenarioInputSchema>;

export const testCaseSchema = testCaseDraftSchema.extend({
  ...recordFields,
  scenarioId: z.string().uuid(),
  requirementId: z.string().uuid(),
});
export type TestCase = z.infer<typeof testCaseSchema>;
export const testCaseListSchema = z.array(testCaseSchema);

export const testCaseInputSchema = testCaseDraftSchema;
export type TestCaseInput = z.infer<typeof testCaseInputSchema>;

export const reviewStatusInputSchema = z.object({ status: reviewStatusSchema });
export type ReviewStatusInput = z.infer<typeof reviewStatusInputSchema>;

export const scenarioListQuerySchema = z.object({
  requirementId: z.string().uuid().optional(),
  status: reviewStatusSchema.optional(),
});
export type ScenarioListQuery = z.infer<typeof scenarioListQuerySchema>;

export const testCaseListQuerySchema = z.object({
  requirementId: z.string().uuid().optional(),
  scenarioId: z.string().uuid().optional(),
  status: reviewStatusSchema.optional(),
});
export type TestCaseListQuery = z.infer<typeof testCaseListQuerySchema>;

export const generateScenariosInputSchema = z.object({
  refreshAnalysis: z.boolean().default(false),
});
export type GenerateScenariosInput = z.input<typeof generateScenariosInputSchema>;

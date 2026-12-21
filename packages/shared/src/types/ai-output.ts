import { z } from 'zod';
import type { AiOutputSchemaName } from '../tokens/skills';
import { REQUIREMENT_PRIORITIES } from '../tokens/requirements';
import { HEALING_CONFIDENCE, SCENARIO_TYPES } from '../tokens/test-design';
import { duplicateCheckOutputSchema, workItemAssessmentOutputSchema } from './integration';
import {
  COVERAGE_STATUSES,
  DEFECT_SEVERITIES,
  FAILURE_CATEGORIES,
  REVIEW_VERDICTS,
} from '../tokens/quality';

const AI_TEXT_MAX = 4000;
const AI_LIST_MAX = 40;
const AI_SCENARIOS_MAX = 30;
const AI_TEST_CASES_MAX = 20;
const AI_STEPS_MAX = 40;
const AI_CODE_MAX = 200000;
const PYTHON_TEST_FILE_PATTERN = /^test_[a-z0-9_]+\.py$/;

const text = z.string().trim().min(1).max(AI_TEXT_MAX);
const textList = z.array(text).max(AI_LIST_MAX);
const priority = z.enum(REQUIREMENT_PRIORITIES);

export const requirementAnalysisOutputSchema = z.object({
  summary: text,
  actors: textList,
  functionalPoints: textList.min(1),
  businessRules: textList,
  dataInputs: textList,
  risks: textList,
  ambiguities: textList,
  outOfScope: textList,
});
export type RequirementAnalysisOutput = z.infer<typeof requirementAnalysisOutputSchema>;

export const scenarioDraftSchema = z.object({
  title: text,
  description: text,
  type: z.enum(SCENARIO_TYPES),
  priority,
  preconditions: textList,
  coveredCriteria: textList,
});
export type ScenarioDraft = z.infer<typeof scenarioDraftSchema>;

export const testScenariosOutputSchema = z.object({
  scenarios: z.array(scenarioDraftSchema).min(1).max(AI_SCENARIOS_MAX),
});

export const testStepSchema = z.object({
  action: text,
  expectedResult: text,
});
export type TestStep = z.infer<typeof testStepSchema>;

export const testDataItemSchema = z.object({
  field: text,
  value: z.string().max(AI_TEXT_MAX),
});
export type TestDataItem = z.infer<typeof testDataItemSchema>;

export const testCaseDraftSchema = z.object({
  title: text,
  objective: text,
  preconditions: textList,
  steps: z.array(testStepSchema).min(1).max(AI_STEPS_MAX),
  testData: z.array(testDataItemSchema).max(AI_LIST_MAX),
  priority,
  tags: textList,
});
export type TestCaseDraft = z.infer<typeof testCaseDraftSchema>;

export const testCasesOutputSchema = z.object({
  testCases: z.array(testCaseDraftSchema).min(1).max(AI_TEST_CASES_MAX),
});

export const playwrightScriptOutputSchema = z.object({
  fileName: z.string().regex(PYTHON_TEST_FILE_PATTERN),
  code: z.string().min(1).max(AI_CODE_MAX),
  pageObjects: textList,
  notes: textList,
});
export type PlaywrightScriptOutput = z.infer<typeof playwrightScriptOutputSchema>;

export const testHealingOutputSchema = z.object({
  rootCause: text,
  fixSummary: text,
  code: z.string().min(1).max(AI_CODE_MAX),
  confidence: z.enum(HEALING_CONFIDENCE),
});
export type TestHealingOutput = z.infer<typeof testHealingOutputSchema>;

const score = z.number().int().min(0).max(100);

export const coverageAnalysisOutputSchema = z.object({
  summary: text,
  coverageScore: score,
  criteria: z
    .array(
      z.object({
        criterion: text,
        status: z.enum(COVERAGE_STATUSES),
        coveredBy: textList,
        notes: z.string().max(AI_TEXT_MAX).default(''),
      }),
    )
    .max(AI_LIST_MAX),
  gaps: z
    .array(
      z.object({
        description: text,
        risk: priority,
        suggestedScenario: scenarioDraftSchema,
      }),
    )
    .max(AI_LIST_MAX),
});
export type CoverageAnalysisOutput = z.infer<typeof coverageAnalysisOutputSchema>;

export const testCaseReviewOutputSchema = z.object({
  score,
  verdict: z.enum(REVIEW_VERDICTS),
  summary: text,
  dimensions: z
    .array(z.object({ name: text, score, comment: text }))
    .min(1)
    .max(12),
  issues: z
    .array(
      z.object({
        severity: z.enum(['low', 'medium', 'high']),
        message: text,
        stepNumber: z.number().int().positive().nullable().default(null),
      }),
    )
    .max(AI_LIST_MAX),
  suggestions: textList,
});
export type TestCaseReviewOutput = z.infer<typeof testCaseReviewOutputSchema>;

export const failureTriageOutputSchema = z.object({
  category: z.enum(FAILURE_CATEGORIES),
  confidence: z.enum(HEALING_CONFIDENCE),
  rootCause: text,
  summary: text,
  evidence: textList.min(1),
  recommendations: textList.min(1),
});
export type FailureTriageOutput = z.infer<typeof failureTriageOutputSchema>;

export const defectReportOutputSchema = z.object({
  title: z.string().trim().min(1).max(200),
  summary: text,
  stepsToReproduce: textList.min(1),
  expectedResult: text,
  actualResult: text,
  severity: z.enum(DEFECT_SEVERITIES),
});
export type DefectReportOutput = z.infer<typeof defectReportOutputSchema>;

export const qualityInsightsOutputSchema = z.object({
  headline: text,
  overallAssessment: text,
  risks: z.array(z.object({ title: text, detail: text, severity: priority })).max(AI_LIST_MAX),
  recommendations: z
    .array(z.object({ title: text, detail: text, impact: priority }))
    .min(1)
    .max(AI_LIST_MAX),
});
export type QualityInsightsOutput = z.infer<typeof qualityInsightsOutputSchema>;

export const AI_OUTPUT_SCHEMAS = {
  requirementAnalysis: requirementAnalysisOutputSchema,
  testScenarios: testScenariosOutputSchema,
  testCases: testCasesOutputSchema,
  playwrightScript: playwrightScriptOutputSchema,
  testHealing: testHealingOutputSchema,
  coverageAnalysis: coverageAnalysisOutputSchema,
  testCaseReview: testCaseReviewOutputSchema,
  failureTriage: failureTriageOutputSchema,
  defectReport: defectReportOutputSchema,
  qualityInsights: qualityInsightsOutputSchema,
  workItemAssessment: workItemAssessmentOutputSchema,
  duplicateDetection: duplicateCheckOutputSchema,
} satisfies Record<AiOutputSchemaName, z.ZodTypeAny>;

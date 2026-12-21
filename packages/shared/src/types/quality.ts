import { z } from 'zod';
import { REQUIREMENT_PRIORITIES } from '../tokens/requirements';
import { INTEGRATION_PROVIDERS } from '../tokens/integrations';
import { RUN_STATUSES } from '../tokens/runs';
import { HEALING_CONFIDENCE } from '../tokens/test-design';
import {
  APPROVAL_KINDS,
  GATE_STATUSES,
  READINESS_VERDICTS,
  DEFECT_SEVERITIES,
  DEFECT_STATUSES,
  FAILURE_CATEGORIES,
  REVIEW_VERDICTS,
  TRACE_STAGES,
} from '../tokens/quality';
import {
  coverageAnalysisOutputSchema,
  qualityInsightsOutputSchema,
  testCaseReviewOutputSchema,
} from './ai-output';

const TITLE_MAX = 200;
const TEXT_MAX = 4000;
const LIST_MAX = 40;

// ---------------------------------------------------------------- traceability

export const traceabilityRowSchema = z.object({
  requirementId: z.string().uuid(),
  title: z.string(),
  priority: z.enum(REQUIREMENT_PRIORITIES),
  externalId: z.string().nullable(),
  criteriaCount: z.number().int().nonnegative(),
  scenarios: z.number().int().nonnegative(),
  approvedScenarios: z.number().int().nonnegative(),
  testCases: z.number().int().nonnegative(),
  approvedTestCases: z.number().int().nonnegative(),
  scripts: z.number().int().nonnegative(),
  passingScripts: z.number().int().nonnegative(),
  failingScripts: z.number().int().nonnegative(),
  lastRunStatus: z.enum(RUN_STATUSES).nullable(),
  lastRunAt: z.coerce.date().nullable(),
  openDefects: z.number().int().nonnegative(),
  coverageScore: z.number().int().min(0).max(100).nullable(),
  coverageAnalysedAt: z.coerce.date().nullable(),
  stage: z.enum(TRACE_STAGES),
});
export type TraceabilityRow = z.infer<typeof traceabilityRowSchema>;

export const traceabilityMatrixSchema = z.object({
  rows: z.array(traceabilityRowSchema),
  totals: z.object({
    requirements: z.number().int().nonnegative(),
    withApprovedTests: z.number().int().nonnegative(),
    automated: z.number().int().nonnegative(),
    passing: z.number().int().nonnegative(),
    failing: z.number().int().nonnegative(),
    untested: z.number().int().nonnegative(),
  }),
});
export type TraceabilityMatrix = z.infer<typeof traceabilityMatrixSchema>;

// ---------------------------------------------------------------- coverage

export const coverageReportSchema = z.object({
  id: z.string().uuid(),
  requirementId: z.string().uuid(),
  score: z.number().int(),
  content: coverageAnalysisOutputSchema,
  createdAt: z.coerce.date(),
});
export type CoverageReport = z.infer<typeof coverageReportSchema>;

export const latestCoverageResponseSchema = z.object({ report: coverageReportSchema.nullable() });
export type LatestCoverageResponse = z.infer<typeof latestCoverageResponseSchema>;

export const applyGapInputSchema = z.object({
  reportId: z.string().uuid(),
  gapIndex: z.number().int().nonnegative(),
});
export type ApplyGapInput = z.infer<typeof applyGapInputSchema>;

// ---------------------------------------------------------------- test case review

export const testCaseReviewSchema = z.object({
  id: z.string().uuid(),
  testCaseId: z.string().uuid(),
  score: z.number().int(),
  verdict: z.enum(REVIEW_VERDICTS),
  content: testCaseReviewOutputSchema,
  createdAt: z.coerce.date(),
});
export type TestCaseReview = z.infer<typeof testCaseReviewSchema>;

export const latestReviewResponseSchema = z.object({ review: testCaseReviewSchema.nullable() });
export type LatestReviewResponse = z.infer<typeof latestReviewResponseSchema>;

// ---------------------------------------------------------------- failure investigation

export const investigationTraceStepSchema = z.object({
  node: z.string(),
  summary: z.string(),
  at: z.coerce.date(),
});
export type InvestigationTraceStep = z.infer<typeof investigationTraceStepSchema>;

export const failureAnalysisSchema = z.object({
  id: z.string().uuid(),
  runId: z.string().uuid(),
  category: z.enum(FAILURE_CATEGORIES),
  confidence: z.enum(HEALING_CONFIDENCE),
  rootCause: z.string(),
  summary: z.string(),
  evidence: z.array(z.string()),
  recommendations: z.array(z.string()),
  flakinessScore: z.number().int().min(0).max(100),
  trace: z.array(investigationTraceStepSchema),
  defectId: z.string().uuid().nullable(),
  proposalId: z.string().uuid().nullable(),
  createdAt: z.coerce.date(),
});
export type FailureAnalysis = z.infer<typeof failureAnalysisSchema>;

export const latestInvestigationResponseSchema = z.object({
  analysis: failureAnalysisSchema.nullable(),
});
export type LatestInvestigationResponse = z.infer<typeof latestInvestigationResponseSchema>;

export const startInvestigationInputSchema = z.object({
  /** Let the agent explore the app and draft a script fix when it finds a script issue. */
  allowHealing: z.boolean().default(true),
});
export type StartInvestigationInput = z.input<typeof startInvestigationInputSchema>;

// ---------------------------------------------------------------- defects

const defectText = z.string().trim().max(TEXT_MAX);

export const defectInputSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(TITLE_MAX),
  summary: defectText.min(1, 'Summary is required'),
  stepsToReproduce: z.array(z.string().trim().min(1).max(TEXT_MAX)).max(LIST_MAX).default([]),
  expectedResult: defectText.default(''),
  actualResult: defectText.default(''),
  severity: z.enum(DEFECT_SEVERITIES).default('medium'),
  priority: z.enum(REQUIREMENT_PRIORITIES).default('medium'),
  testCaseId: z.string().uuid().nullable().optional(),
  requirementId: z.string().uuid().nullable().optional(),
  runId: z.string().uuid().nullable().optional(),
});
export type DefectInput = z.input<typeof defectInputSchema>;

export const defectUpdateSchema = defectInputSchema
  .pick({
    title: true,
    summary: true,
    stepsToReproduce: true,
    expectedResult: true,
    actualResult: true,
    severity: true,
    priority: true,
  })
  .partial();
export type DefectUpdate = z.input<typeof defectUpdateSchema>;

export const defectStatusInputSchema = z.object({ status: z.enum(DEFECT_STATUSES) });
export type DefectStatusInput = z.infer<typeof defectStatusInputSchema>;

export const defectSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  title: z.string(),
  summary: z.string(),
  stepsToReproduce: z.array(z.string()),
  expectedResult: z.string(),
  actualResult: z.string(),
  severity: z.enum(DEFECT_SEVERITIES),
  priority: z.enum(REQUIREMENT_PRIORITIES),
  status: z.enum(DEFECT_STATUSES),
  origin: z.enum(['ai', 'manual']),
  integrationId: z.string().uuid().nullable(),
  integrationName: z.string().nullable(),
  integrationProvider: z.enum(INTEGRATION_PROVIDERS).nullable(),
  externalId: z.string().nullable(),
  externalUrl: z.string().nullable(),
  raisedAt: z.coerce.date().nullable(),
  runId: z.string().uuid().nullable(),
  testCaseId: z.string().uuid().nullable(),
  testCaseTitle: z.string().nullable(),
  requirementId: z.string().uuid().nullable(),
  requirementTitle: z.string().nullable(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});
export type Defect = z.infer<typeof defectSchema>;

export const defectListQuerySchema = z.object({
  status: z.enum(DEFECT_STATUSES).optional(),
  severity: z.enum(DEFECT_SEVERITIES).optional(),
});
export type DefectListQuery = z.input<typeof defectListQuerySchema>;

// ---------------------------------------------------------------- insights

const insightItemSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  detail: z.string(),
});
export type InsightItem = z.infer<typeof insightItemSchema>;

export const qualityInsightsSchema = z.object({
  qualityScore: z.number().int().min(0).max(100).nullable(),
  scoreParts: z.object({
    coverage: z.number().int().min(0).max(100).nullable(),
    passRate: z.number().int().min(0).max(100).nullable(),
    stability: z.number().int().min(0).max(100).nullable(),
    reviewHealth: z.number().int().min(0).max(100).nullable(),
  }),
  untestedRequirements: z.array(insightItemSchema),
  flakyScripts: z.array(insightItemSchema),
  failingScripts: z.array(insightItemSchema),
  staleScripts: z.array(insightItemSchema),
  pendingReviews: z.object({
    scenarios: z.number().int().nonnegative(),
    testCases: z.number().int().nonnegative(),
    healingProposals: z.number().int().nonnegative(),
    draftDefects: z.number().int().nonnegative(),
  }),
  failureCategories: z.array(
    z.object({ category: z.enum(FAILURE_CATEGORIES), count: z.number().int().nonnegative() }),
  ),
  openDefectsBySeverity: z.array(
    z.object({ severity: z.enum(DEFECT_SEVERITIES), count: z.number().int().nonnegative() }),
  ),
  aiSummary: z
    .object({ content: qualityInsightsOutputSchema, createdAt: z.coerce.date() })
    .nullable(),
});
export type QualityInsights = z.infer<typeof qualityInsightsSchema>;

// ---------------------------------------------------------------- release readiness

export const readinessGateSchema = z.object({
  key: z.string(),
  label: z.string(),
  status: z.enum(GATE_STATUSES),
  detail: z.string(),
});
export type ReadinessGate = z.infer<typeof readinessGateSchema>;

export const regressionCandidateSchema = z.object({
  requirementId: z.string().uuid(),
  title: z.string(),
  priority: z.enum(REQUIREMENT_PRIORITIES),
  externalId: z.string().nullable(),
  riskScore: z.number().int().min(0).max(100),
  reasons: z.array(z.string()),
  automated: z.boolean(),
});
export type RegressionCandidate = z.infer<typeof regressionCandidateSchema>;

export const releaseReadinessSchema = z.object({
  verdict: z.enum(READINESS_VERDICTS),
  qualityScore: z.number().int().min(0).max(100).nullable(),
  gates: z.array(readinessGateSchema),
  /** Highest-risk requirements first: run these in regression before a release. */
  regression: z.array(regressionCandidateSchema),
  generatedAt: z.coerce.date(),
});
export type ReleaseReadiness = z.infer<typeof releaseReadinessSchema>;

// ---------------------------------------------------------------- approvals

export const approvalItemSchema = z.object({
  kind: z.enum(APPROVAL_KINDS),
  id: z.string().uuid(),
  title: z.string(),
  detail: z.string(),
  origin: z.enum(['ai', 'manual']),
  createdAt: z.coerce.date(),
  /** The page where the item is reviewed, with the id it needs. */
  link: z.object({ route: z.string(), param: z.string().nullable() }),
});
export type ApprovalItem = z.infer<typeof approvalItemSchema>;

export const approvalQueueSchema = z.object({
  counts: z.record(z.enum(APPROVAL_KINDS), z.number().int().nonnegative()),
  total: z.number().int().nonnegative(),
  items: z.array(approvalItemSchema),
});
export type ApprovalQueue = z.infer<typeof approvalQueueSchema>;

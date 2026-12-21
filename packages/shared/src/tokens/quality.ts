import type { PastelKey } from '../theme/palette';
import { API_BASE_PATH } from './api';

export const TRACEABILITY_ROUTE = '/traceability';
export const INSIGHTS_ROUTE = '/insights';
export const DEFECTS_ROUTE = '/defects';
export const AI_ACTIVITY_ROUTE = '/ai-activity';
export const RELEASE_READINESS_ROUTE = '/release-readiness';
export const APPROVALS_ROUTE = '/approvals';

export const QUALITY_CONTROLLER_PATH = 'quality';
const QUALITY_API_PATH = `${API_BASE_PATH}/${QUALITY_CONTROLLER_PATH}`;

export const QUALITY_API_ROUTES = {
  traceability: `${QUALITY_API_PATH}/traceability`,
  coverage: (requirementId: string) => `${QUALITY_API_PATH}/requirements/${requirementId}/coverage`,
  applyGap: (requirementId: string) =>
    `${QUALITY_API_PATH}/requirements/${requirementId}/coverage/apply-gap`,
  review: (testCaseId: string) => `${QUALITY_API_PATH}/test-cases/${testCaseId}/review`,
  insights: `${QUALITY_API_PATH}/insights`,
  insightsSummary: `${QUALITY_API_PATH}/insights/summary`,
  releaseReadiness: `${QUALITY_API_PATH}/release-readiness`,
  approvals: `${QUALITY_API_PATH}/approvals`,
} as const;

export const READINESS_VERDICTS = ['ready', 'at_risk', 'blocked'] as const;
export type ReadinessVerdict = (typeof READINESS_VERDICTS)[number];

export const READINESS_VERDICT_LABELS: Record<ReadinessVerdict, string> = {
  ready: 'Ready to release',
  at_risk: 'Release at risk',
  blocked: 'Release blocked',
};

export const GATE_STATUSES = ['pass', 'warn', 'fail'] as const;
export type GateStatus = (typeof GATE_STATUSES)[number];

/** Thresholds for the release readiness gates. */
export const READINESS_THRESHOLDS = {
  passRatePass: 95,
  passRateWarn: 80,
  coveragePass: 80,
  coverageWarn: 50,
  regressionListSize: 15,
} as const;

export const APPROVAL_KINDS = ['scenario', 'test_case', 'script_fix', 'defect'] as const;
export type ApprovalKind = (typeof APPROVAL_KINDS)[number];

export const APPROVAL_KIND_LABELS: Record<ApprovalKind, string> = {
  scenario: 'Test scenario',
  test_case: 'Test case',
  script_fix: 'Script fix',
  defect: 'Defect',
};

export const FAILURE_ANALYSIS_CONTROLLER_PATH = 'failure-analyses';
export const FAILURE_ANALYSIS_API_ROUTES = {
  forRun: (runId: string) => `${API_BASE_PATH}/test-runs/${runId}/investigation`,
  list: `${API_BASE_PATH}/${FAILURE_ANALYSIS_CONTROLLER_PATH}`,
} as const;

export const DEFECTS_CONTROLLER_PATH = 'defects';
const DEFECTS_API_PATH = `${API_BASE_PATH}/${DEFECTS_CONTROLLER_PATH}`;
export const DEFECT_API_ROUTES = {
  list: DEFECTS_API_PATH,
  detail: (defectId: string) => `${DEFECTS_API_PATH}/${defectId}`,
  status: (defectId: string) => `${DEFECTS_API_PATH}/${defectId}/status`,
} as const;

export const FAILURE_CATEGORIES = [
  'product_defect',
  'script_defect',
  'environment',
  'test_data',
  'flaky',
] as const;
export type FailureCategory = (typeof FAILURE_CATEGORIES)[number];

export const FAILURE_CATEGORY_LABELS: Record<FailureCategory, string> = {
  product_defect: 'Product defect',
  script_defect: 'Test script issue',
  environment: 'Environment issue',
  test_data: 'Test data issue',
  flaky: 'Flaky test',
};

export const FAILURE_CATEGORY_ACCENTS: Record<FailureCategory, PastelKey> = {
  product_defect: 'rose',
  script_defect: 'peach',
  environment: 'lemon',
  test_data: 'sky',
  flaky: 'lavender',
};

export const DEFECT_SEVERITIES = ['low', 'medium', 'high', 'critical'] as const;
export type DefectSeverity = (typeof DEFECT_SEVERITIES)[number];

export const DEFECT_SEVERITY_LABELS: Record<DefectSeverity, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  critical: 'Critical',
};

export const DEFECT_STATUSES = ['draft', 'open', 'resolved', 'dismissed'] as const;
export type DefectStatus = (typeof DEFECT_STATUSES)[number];

export const DEFECT_STATUS_LABELS: Record<DefectStatus, string> = {
  draft: 'Draft (needs review)',
  open: 'Open',
  resolved: 'Resolved',
  dismissed: 'Dismissed',
};

export const DEFECT_STATUS_ACCENTS: Record<DefectStatus, PastelKey> = {
  draft: 'lemon',
  open: 'rose',
  resolved: 'mint',
  dismissed: 'sky',
};

/** Allowed status moves. Leaving draft needs review permission. */
export const DEFECT_TRANSITIONS: Record<DefectStatus, readonly DefectStatus[]> = {
  draft: ['open', 'dismissed'],
  open: ['resolved', 'dismissed'],
  resolved: ['open'],
  dismissed: ['open'],
};

export const COVERAGE_STATUSES = ['covered', 'partial', 'missing'] as const;
export type CoverageStatus = (typeof COVERAGE_STATUSES)[number];

export const COVERAGE_STATUS_LABELS: Record<CoverageStatus, string> = {
  covered: 'Covered',
  partial: 'Partly covered',
  missing: 'Not covered',
};

export const REVIEW_VERDICTS = ['ready', 'needs_work', 'poor'] as const;
export type ReviewVerdict = (typeof REVIEW_VERDICTS)[number];

export const REVIEW_VERDICT_LABELS: Record<ReviewVerdict, string> = {
  ready: 'Ready',
  needs_work: 'Needs work',
  poor: 'Poor',
};

export const TRACE_STAGES = [
  'none',
  'designed',
  'approved',
  'automated',
  'passing',
  'failing',
] as const;
export type TraceStage = (typeof TRACE_STAGES)[number];

export const TRACE_STAGE_LABELS: Record<TraceStage, string> = {
  none: 'No tests',
  designed: 'Designed',
  approved: 'Approved',
  automated: 'Automated',
  passing: 'Passing',
  failing: 'Failing',
};

export const INSIGHT_STALE_DAYS = 14;
export const INSIGHT_LIST_LIMIT = 8;
export const FLAKY_MIN_FLIPS = 2;

export const QUALITY_MESSAGES = {
  defectNotFound: 'Defect not found',
  invalidTransition: (from: string, to: string) => `A defect cannot move from ${from} to ${to}.`,
  runNotFailed: 'Only failed or errored runs can be investigated.',
  analysisNotFound: 'No investigation has been run for this test run yet.',
  coverageNotFound: 'No coverage analysis has been run for this requirement yet.',
  gapNotFound: 'That coverage gap does not exist in the latest analysis.',
  reviewNotFound: 'No review has been run for this test case yet.',
} as const;

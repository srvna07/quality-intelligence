import type { PastelKey } from '../theme/palette';
import { DASHBOARD_ROUTE } from './auth';
import { ADMIN_ROUTE, type PermissionKey } from './rbac';
import { SKILLS_ROUTE } from './skills';
import {
  AI_ACTIVITY_ROUTE,
  APPROVALS_ROUTE,
  DEFECTS_ROUTE,
  INSIGHTS_ROUTE,
  RELEASE_READINESS_ROUTE,
  TRACEABILITY_ROUTE,
} from './quality';
import { INTEGRATIONS_ROUTE } from './integrations';

export const REQUIREMENTS_ROUTE = '/requirements';
export const TEST_SCENARIOS_ROUTE = '/test-scenarios';
export const TEST_CASES_ROUTE = '/test-cases';
export const TEST_SCRIPTS_ROUTE = '/test-scripts';
export const TEST_RUNNER_ROUTE = '/test-runner';
export const AUDIT_LOG_ROUTE = `${ADMIN_ROUTE}/audit`;

export const NAV_ITEM_KEYS = [
  'dashboard',
  'insights',
  'releaseReadiness',
  'approvals',
  'requirements',
  'traceability',
  'testScenarios',
  'testCases',
  'testScripts',
  'testRunner',
  'defects',
  'integrations',
  'aiActivity',
  'skills',
  'administration',
  'auditLog',
] as const;
export type NavItemKey = (typeof NAV_ITEM_KEYS)[number];

export const NAV_LABELS: Record<NavItemKey, string> = {
  dashboard: 'Dashboard',
  insights: 'Quality Insights',
  releaseReadiness: 'Release Readiness',
  approvals: 'Approvals',
  traceability: 'Traceability & Coverage',
  defects: 'Defects',
  integrations: 'Integrations',
  aiActivity: 'AI Activity',
  administration: 'Administration',
  requirements: 'Requirements / User Stories',
  testScenarios: 'Test Scenarios',
  testCases: 'Test Cases',
  testScripts: 'Test Scripts',
  testRunner: 'Test Runner',
  skills: 'Skills',
  auditLog: 'Audit Log',
};

export const NAV_ROUTES: Record<NavItemKey, string> = {
  dashboard: DASHBOARD_ROUTE,
  insights: INSIGHTS_ROUTE,
  releaseReadiness: RELEASE_READINESS_ROUTE,
  approvals: APPROVALS_ROUTE,
  traceability: TRACEABILITY_ROUTE,
  defects: DEFECTS_ROUTE,
  integrations: INTEGRATIONS_ROUTE,
  aiActivity: AI_ACTIVITY_ROUTE,
  administration: ADMIN_ROUTE,
  requirements: REQUIREMENTS_ROUTE,
  testScenarios: TEST_SCENARIOS_ROUTE,
  testCases: TEST_CASES_ROUTE,
  testScripts: TEST_SCRIPTS_ROUTE,
  testRunner: TEST_RUNNER_ROUTE,
  skills: SKILLS_ROUTE,
  auditLog: AUDIT_LOG_ROUTE,
};

export const NAV_ACCENTS: Record<NavItemKey, PastelKey> = {
  dashboard: 'lavender',
  insights: 'mint',
  releaseReadiness: 'peach',
  approvals: 'lemon',
  traceability: 'sky',
  defects: 'rose',
  integrations: 'peach',
  aiActivity: 'lavender',
  administration: 'sky',
  requirements: 'sky',
  testScenarios: 'mint',
  testCases: 'peach',
  testScripts: 'rose',
  testRunner: 'lemon',
  skills: 'lavender',
  auditLog: 'sky',
};

export const NAV_CHIP_LABELS = {
  comingSoon: 'Coming soon',
} as const;

export type NavChipColor = 'default' | 'primary' | 'secondary';

export interface NavChip {
  label: string;
  color: NavChipColor;
}

export interface NavItem {
  section: string;
  key: NavItemKey;
  label: string;
  route: string;
  accent: PastelKey;
  chip?: NavChip;
  permission: PermissionKey;
}

const NAV_CHIPS: Partial<Record<NavItemKey, NavChip>> = {};

const NAV_PERMISSIONS: Record<NavItemKey, PermissionKey> = {
  dashboard: 'dashboard:view',
  insights: 'quality-insights:view',
  releaseReadiness: 'reports:view',
  approvals: 'test-cases:view',
  requirements: 'requirements:view',
  traceability: 'traceability:view',
  testScenarios: 'scenarios:view',
  testCases: 'test-cases:view',
  testScripts: 'test-scripts:view',
  testRunner: 'test-runs:view',
  defects: 'defects:view',
  integrations: 'integrations:view',
  aiActivity: 'ai-activity:view',
  skills: 'skills:view',
  administration: 'employees:view',
  auditLog: 'audit-logs:view',
};

export const NAV_SECTIONS = [
  {
    key: 'overview',
    label: 'Overview',
    items: ['dashboard', 'insights', 'releaseReadiness', 'approvals'],
  },
  {
    key: 'design',
    label: 'Requirements & design',
    items: ['requirements', 'traceability', 'testScenarios', 'testCases'],
  },
  { key: 'automation', label: 'Automation', items: ['testScripts', 'testRunner', 'defects'] },
  { key: 'platform', label: 'Platform', items: ['integrations', 'aiActivity', 'skills'] },
  { key: 'admin', label: 'Administration', items: ['administration', 'auditLog'] },
] as const satisfies readonly { key: string; label: string; items: readonly NavItemKey[] }[];

const sectionOf = (key: NavItemKey) =>
  NAV_SECTIONS.find((section) => (section.items as readonly NavItemKey[]).includes(key))?.label ??
  '';

export const NAV_ITEMS: readonly NavItem[] = NAV_ITEM_KEYS.map((key) => ({
  key,
  section: sectionOf(key),
  label: NAV_LABELS[key],
  route: NAV_ROUTES[key],
  accent: NAV_ACCENTS[key],
  chip: NAV_CHIPS[key],
  permission: NAV_PERMISSIONS[key],
}));

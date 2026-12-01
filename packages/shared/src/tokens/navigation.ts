import type { PastelKey } from '../theme/palette';
import { DASHBOARD_ROUTE } from './auth';
import { PERMISSIONS, type Permission } from './roles';
import { SKILLS_ROUTE } from './skills';

export const REQUIREMENTS_ROUTE = '/requirements';
export const TEST_SCENARIOS_ROUTE = '/test-scenarios';
export const TEST_CASES_ROUTE = '/test-cases';
export const TEST_SCRIPTS_ROUTE = '/test-scripts';
export const TEST_RUNNER_ROUTE = '/test-runner';
export const AUDIT_LOG_ROUTE = '/audit-log';

export const NAV_ITEM_KEYS = [
  'dashboard',
  'requirements',
  'testScenarios',
  'testCases',
  'testScripts',
  'testRunner',
  'skills',
  'auditLog',
] as const;
export type NavItemKey = (typeof NAV_ITEM_KEYS)[number];

export const NAV_LABELS: Record<NavItemKey, string> = {
  dashboard: 'Dashboard',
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
  key: NavItemKey;
  label: string;
  route: string;
  accent: PastelKey;
  chip?: NavChip;
  permission?: Permission;
}

const NAV_CHIPS: Partial<Record<NavItemKey, NavChip>> = {};

const NAV_PERMISSIONS: Partial<Record<NavItemKey, Permission>> = {
  auditLog: PERMISSIONS.auditRead,
};

export const NAV_ITEMS: readonly NavItem[] = NAV_ITEM_KEYS.map((key) => ({
  key,
  label: NAV_LABELS[key],
  route: NAV_ROUTES[key],
  accent: NAV_ACCENTS[key],
  chip: NAV_CHIPS[key],
  permission: NAV_PERMISSIONS[key],
}));

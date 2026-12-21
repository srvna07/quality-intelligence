import type { PermissionKey } from '@quality-intelligence/shared/tokens';
import type { SeedMembership } from '../../prisma/seed-runner';

export const TEST_PASSWORD = 'Test-Password-123';

export const TEST_ROLES = ['admin', 'qa_lead', 'tester'] as const;
export type TestRole = (typeof TEST_ROLES)[number];

export const TEST_USERS: Record<TestRole, string> = {
  admin: 'admin@qi.test',
  qa_lead: 'lead@qi.test',
  tester: 'tester@qi.test',
};

/** The former QA lead: creates projects and edits skills; project access comes from projects. */
export const LEAD_ORG_PERMISSIONS: PermissionKey[] = [
  'projects:create',
  'employees:view',
  'skills:view',
  'skills:create',
  'skills:edit',
];

export const TEST_MEMBERSHIPS: Record<TestRole, SeedMembership> = {
  admin: { kind: 'owner' },
  qa_lead: { kind: 'custom', key: 'lead', name: 'Lead', permissions: LEAD_ORG_PERMISSIONS },
  tester: { kind: 'system', role: 'org-member' },
};

/** The project role each test user gets when added to a project. */
export const TEST_PROJECT_ROLES: Record<TestRole, string> = {
  admin: 'project-admin',
  qa_lead: 'qa-lead',
  tester: 'qa-engineer',
};

export const TEST_ORGANIZATION = 'QI Test Organisation';

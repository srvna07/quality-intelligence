import {
  ORGANIZATION_PERMISSIONS,
  PERMISSION_CATALOG,
  PERMISSION_KEYS,
  PROJECT_PERMISSIONS,
  SYSTEM_ORG_ROLES,
  SYSTEM_PROJECT_ROLES,
} from '@quality-intelligence/shared/tokens';
import { SYSTEM_ROLE_DEFINITIONS } from './system-roles';

describe('permission catalogue and system roles', () => {
  it('gives every permission a module, a scope and a label, with unique keys', () => {
    expect(new Set(PERMISSION_KEYS).size).toBe(PERMISSION_KEYS.length);
    for (const key of PERMISSION_KEYS) {
      expect(key).toMatch(/^[a-z-]+:[a-z-]+$/);
      expect(PERMISSION_CATALOG[key].label.length).toBeGreaterThan(5);
    }
    expect(ORGANIZATION_PERMISSIONS.length + PROJECT_PERMISSIONS.length).toBe(
      PERMISSION_KEYS.length,
    );
  });

  it('keeps each system role inside its own scope, with known permissions only', () => {
    for (const role of SYSTEM_ROLE_DEFINITIONS) {
      for (const permission of role.permissions) {
        expect(PERMISSION_KEYS).toContain(permission);
        expect(PERMISSION_CATALOG[permission as keyof typeof PERMISSION_CATALOG].scope).toBe(
          role.scope,
        );
      }
    }
  });

  it('orders the defaults from most to least access', () => {
    expect(SYSTEM_ORG_ROLES['org-owner'].permissions).toContain('organisation:manage-ownership');
    expect(SYSTEM_ORG_ROLES['org-admin'].permissions).not.toContain(
      'organisation:manage-ownership',
    );
    expect(SYSTEM_ORG_ROLES['org-admin'].permissions).toContain('projects:access-all');
    expect(SYSTEM_ORG_ROLES['org-member'].permissions).not.toContain('projects:access-all');
    const size = (key: keyof typeof SYSTEM_PROJECT_ROLES) =>
      SYSTEM_PROJECT_ROLES[key].permissions.length;
    expect(size('project-admin')).toBe(PROJECT_PERMISSIONS.length);
    expect(size('qa-lead')).toBeGreaterThan(size('qa-engineer'));
    expect(size('qa-engineer')).toBeGreaterThan(size('viewer'));
    expect(SYSTEM_PROJECT_ROLES.viewer.permissions.every((key) => key.endsWith(':view'))).toBe(
      true,
    );
    expect(SYSTEM_PROJECT_ROLES['qa-lead'].permissions).not.toContain('projects:delete');
  });
});

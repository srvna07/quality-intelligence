import type { Prisma, PrismaClient } from '@prisma/client';
import {
  SYSTEM_ORG_ROLES,
  SYSTEM_PROJECT_ROLES,
  type PermissionScope,
} from '@quality-intelligence/shared/tokens';

type Db = PrismaClient | Prisma.TransactionClient;

interface SystemRoleDefinition {
  scope: PermissionScope;
  key: string;
  name: string;
  description: string;
  permissions: readonly string[];
}

export const SYSTEM_ROLE_DEFINITIONS: SystemRoleDefinition[] = [
  ...Object.entries(SYSTEM_ORG_ROLES).map(([key, role]) => ({
    scope: 'organization' as const,
    key,
    ...role,
  })),
  ...Object.entries(SYSTEM_PROJECT_ROLES).map(([key, role]) => ({
    scope: 'project' as const,
    key,
    ...role,
  })),
];

/**
 * Creates any missing system role of an organisation and makes each one hold exactly the
 * permissions the catalogue gives it. Idempotent; runs at start-up and when an organisation
 * is created, so a code change to a system role reaches every organisation.
 */
export async function syncSystemRoles(db: Db, organizationId: string): Promise<void> {
  for (const definition of SYSTEM_ROLE_DEFINITIONS) {
    const role = await db.role.upsert({
      where: {
        organizationId_scope_key: {
          organizationId,
          scope: definition.scope,
          key: definition.key,
        },
      },
      create: {
        organizationId,
        scope: definition.scope,
        key: definition.key,
        name: definition.name,
        description: definition.description,
        isSystem: true,
      },
      update: {
        name: definition.name,
        description: definition.description,
        isSystem: true,
        isActive: true,
      },
      select: { id: true, permissions: { select: { permission: true } } },
    });
    const wanted = new Set(definition.permissions);
    const current = new Set(role.permissions.map((row) => row.permission));
    const stale = [...current].filter((permission) => !wanted.has(permission));
    const missing = [...wanted].filter((permission) => !current.has(permission));
    if (stale.length) {
      await db.rolePermission.deleteMany({ where: { roleId: role.id, permission: { in: stale } } });
    }
    if (missing.length) {
      await db.rolePermission.createMany({
        data: missing.map((permission) => ({ roleId: role.id, permission })),
        skipDuplicates: true,
      });
    }
  }
}

/** Removes permissions that are no longer in the catalogue from custom roles. */
export async function pruneUnknownPermissions(db: Db, known: readonly string[]): Promise<number> {
  const { count } = await db.rolePermission.deleteMany({
    where: { permission: { notIn: [...known] } },
  });
  return count;
}

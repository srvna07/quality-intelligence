import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  PERMISSION_CATALOG,
  RBAC_MESSAGES,
  isPermissionKey,
  type PermissionScope,
} from '@quality-intelligence/shared/tokens';
import type {
  AuditLog,
  Role,
  RoleInput,
  RoleMember,
  RoleUpdateInput,
} from '@quality-intelligence/shared/types';
import { AuditService } from '../audit/audit.service';
import { isUniqueViolation } from '../common/utils/prisma-error.util';
import { toSlug } from '../common/utils/slug.util';
import { PrismaService } from '../prisma/prisma.service';
import { RbacService, type RbacActor } from '../rbac/rbac.service';

const roleInclude = {
  permissions: { select: { permission: true } },
  _count: {
    select: { orgMembers: true, projectMembers: true, invitations: true, invitationProjects: true },
  },
} satisfies Prisma.RoleInclude;

type RoleRow = Prisma.RoleGetPayload<{ include: typeof roleInclude }>;

const toRole = (row: RoleRow): Role => ({
  id: row.id,
  key: row.key,
  name: row.name,
  description: row.description,
  scope: row.scope,
  isSystem: row.isSystem,
  isActive: row.isActive,
  permissions: row.permissions.map((item) => item.permission).sort(),
  memberCount: row._count.orgMembers + row._count.projectMembers,
  invitationCount: row._count.invitations + row._count.invitationProjects,
  updatedAt: row.updatedAt,
});

/** Validates a permission list for a role scope: known keys, right scope, no duplicates. */
export const validatePermissions = (scope: PermissionScope, permissions: string[]): string[] => {
  const unique = [...new Set(permissions)];
  if (unique.some((key) => !isPermissionKey(key))) {
    throw new BadRequestException(RBAC_MESSAGES.unknownPermission);
  }
  if (unique.some((key) => isPermissionKey(key) && PERMISSION_CATALOG[key].scope !== scope)) {
    throw new BadRequestException(RBAC_MESSAGES.permissionScope);
  }
  return unique.sort();
};

/**
 * Organisation and project roles. System roles come from the catalogue and cannot be changed
 * or deleted, only duplicated. Every change is limited to permissions the actor holds, and is
 * written to the audit log with the permissions before and after.
 */
@Injectable()
export class RolesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly rbac: RbacService,
    private readonly audit: AuditService,
  ) {}

  async list(organizationId: string, scope?: PermissionScope): Promise<Role[]> {
    const rows = await this.prisma.role.findMany({
      where: { organizationId, scope },
      include: roleInclude,
      orderBy: [{ scope: 'asc' }, { isSystem: 'desc' }, { name: 'asc' }],
    });
    return rows.map(toRole);
  }

  async get(organizationId: string, roleId: string): Promise<Role> {
    return toRole(await this.find(organizationId, roleId));
  }

  async create(actor: RbacActor, input: RoleInput): Promise<Role> {
    const permissions = validatePermissions(input.scope, input.permissions);
    await this.rbac.assertCanGrant(actor, permissions);
    const organizationId = actor.organization.id;
    const key = await this.uniqueKey(organizationId, input.scope, input.name);
    const row = await this.prisma.role
      .create({
        data: {
          organizationId,
          scope: input.scope,
          key,
          name: input.name.trim(),
          description: input.description ?? null,
          createdById: actor.id,
          updatedById: actor.id,
          permissions: { create: permissions.map((permission) => ({ permission })) },
        },
        include: roleInclude,
      })
      .catch(this.nameConflict);
    this.record(actor, 'Roles.created', row.id, 201, {
      name: row.name,
      scope: row.scope,
      permissions,
    });
    return toRole(row);
  }

  async update(actor: RbacActor, roleId: string, input: RoleUpdateInput): Promise<Role> {
    const organizationId = actor.organization.id;
    const current = await this.find(organizationId, roleId);
    if (current.isSystem) throw new ForbiddenException(RBAC_MESSAGES.systemRoleLocked);
    const before = current.permissions.map((item) => item.permission).sort();
    const permissions = input.permissions
      ? validatePermissions(current.scope, input.permissions)
      : before;
    // Adding or removing a permission both change what other people can do.
    await this.rbac.assertCanGrant(actor, [...new Set([...before, ...permissions])]);
    const holdsRole = await this.prisma.organizationMember.count({
      where: { userId: actor.id, roleId },
    });
    if (holdsRole && (input.isActive === false || permissions.length < before.length)) {
      throw new ForbiddenException(RBAC_MESSAGES.selfChange);
    }
    const row = await this.prisma
      .$transaction(async (tx) => {
        if (input.permissions) {
          await tx.rolePermission.deleteMany({ where: { roleId } });
          await tx.rolePermission.createMany({
            data: permissions.map((permission) => ({ roleId, permission })),
          });
        }
        return tx.role.update({
          where: { id: roleId },
          data: {
            name: input.name?.trim(),
            description: input.description === undefined ? undefined : input.description,
            isActive: input.isActive,
            updatedById: actor.id,
          },
          include: roleInclude,
        });
      })
      .catch(this.nameConflict);
    this.record(actor, 'Roles.updated', roleId, 200, {
      before: { name: current.name, isActive: current.isActive, permissions: before },
      after: { name: row.name, isActive: row.isActive, permissions },
      added: permissions.filter((key) => !before.includes(key)),
      removed: before.filter((key) => !permissions.includes(key)),
    });
    return toRole(row);
  }

  async duplicate(actor: RbacActor, roleId: string, name: string): Promise<Role> {
    const source = await this.find(actor.organization.id, roleId);
    const role = await this.create(actor, {
      name,
      description: source.description,
      scope: source.scope,
      permissions: source.permissions.map((item) => item.permission),
    });
    this.record(actor, 'Roles.duplicated', role.id, 201, {
      from: { id: source.id, name: source.name },
    });
    return role;
  }

  async remove(actor: RbacActor, roleId: string): Promise<void> {
    const current = await this.find(actor.organization.id, roleId);
    if (current.isSystem) throw new ForbiddenException(RBAC_MESSAGES.systemRoleLocked);
    const inUse =
      current._count.orgMembers +
      current._count.projectMembers +
      current._count.invitations +
      current._count.invitationProjects;
    if (inUse > 0) throw new ConflictException(RBAC_MESSAGES.roleInUse);
    await this.rbac.assertCanGrant(
      actor,
      current.permissions.map((item) => item.permission),
    );
    await this.prisma.role.delete({ where: { id: roleId } });
    this.record(actor, 'Roles.deleted', roleId, 200, {
      name: current.name,
      scope: current.scope,
      permissions: current.permissions.map((item) => item.permission),
    });
  }

  async members(organizationId: string, roleId: string): Promise<RoleMember[]> {
    const role = await this.find(organizationId, roleId);
    if (role.scope === 'organization') {
      const rows = await this.prisma.organizationMember.findMany({
        where: { organizationId, roleId },
        include: { user: true },
        orderBy: { user: { email: 'asc' } },
      });
      return rows.map((row) => ({
        userId: row.userId,
        name: `${row.user.firstName} ${row.user.lastName}`.trim(),
        email: row.user.email,
        projectId: null,
        projectName: null,
      }));
    }
    const rows = await this.prisma.projectMember.findMany({
      where: { roleId, project: { organizationId } },
      include: { user: true, project: { select: { id: true, name: true } } },
      orderBy: [{ project: { name: 'asc' } }, { user: { email: 'asc' } }],
    });
    return rows.map((row) => ({
      userId: row.userId,
      name: `${row.user.firstName} ${row.user.lastName}`.trim(),
      email: row.user.email,
      projectId: row.project.id,
      projectName: row.project.name,
    }));
  }

  /** The audit trail of one role: creation, permission changes, activation. */
  async history(organizationId: string, roleId: string): Promise<AuditLog[]> {
    await this.find(organizationId, roleId);
    const rows = await this.prisma.auditLog.findMany({
      where: { organizationId, entityId: roleId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    const users = await this.prisma.user.findMany({
      where: { id: { in: rows.flatMap((row) => (row.userId ? [row.userId] : [])) } },
      select: { id: true, email: true },
    });
    const emails = new Map(users.map((user) => [user.id, user.email]));
    return rows.map((row) => ({
      id: row.id,
      userId: row.userId,
      userEmail: row.userId ? (emails.get(row.userId) ?? null) : null,
      projectId: row.projectId,
      action: row.action,
      method: row.method,
      route: row.route,
      entityId: row.entityId,
      statusCode: row.statusCode,
      requestId: row.requestId,
      details: row.details,
      createdAt: row.createdAt,
    }));
  }

  private async find(organizationId: string, roleId: string): Promise<RoleRow> {
    const row = await this.prisma.role.findFirst({
      where: { id: roleId, organizationId },
      include: roleInclude,
    });
    if (!row) throw new NotFoundException(RBAC_MESSAGES.roleNotFound);
    return row;
  }

  private async uniqueKey(organizationId: string, scope: PermissionScope, name: string) {
    const base = `custom-${toSlug(name) || 'role'}`;
    let key = base;
    for (
      let suffix = 2;
      (await this.prisma.role.count({ where: { organizationId, scope, key } })) > 0;
      suffix += 1
    ) {
      key = `${base}-${suffix}`;
    }
    return key;
  }

  private nameConflict = (error: unknown): never => {
    if (isUniqueViolation(error)) throw new ConflictException(RBAC_MESSAGES.roleNameTaken);
    throw error;
  };

  private record(
    actor: RbacActor,
    action: string,
    roleId: string,
    statusCode: number,
    details: Prisma.InputJsonValue,
  ) {
    this.audit.record({
      action,
      userId: actor.id,
      organizationId: actor.organization.id,
      entityId: roleId,
      statusCode,
      details,
    });
  }
}

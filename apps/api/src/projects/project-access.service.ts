import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  PROJECT_CREATOR_ROLE_KEY,
  PROJECT_MESSAGES,
  RBAC_MESSAGES,
} from '@quality-intelligence/shared/tokens';
import type {
  ProjectAccess,
  ProjectCandidate,
  ProjectMember,
  Role,
} from '@quality-intelligence/shared/types';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { RbacService, type RbacActor } from '../rbac/rbac.service';

type Db = PrismaService | Prisma.TransactionClient;

/**
 * Project-level isolation and membership. A project is visible only inside its organisation,
 * and only to members (or holders of projects:access-all). Every project-scoped request goes
 * through RbacService; this service adds membership management on top.
 */
@Injectable()
export class ProjectAccessService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly rbac: RbacService,
    private readonly audit: AuditService,
  ) {}

  async canAccess(user: RbacActor, projectId: string): Promise<boolean> {
    return (await this.rbac.projectAccess(user, projectId)) !== null;
  }

  /** Throws 404 so that a non-member cannot tell whether a project exists. */
  async assertAccess(user: RbacActor, projectId: string): Promise<ProjectAccess> {
    const access = await this.rbac.projectAccess(user, projectId);
    if (!access) throw new NotFoundException(PROJECT_MESSAGES.projectNotFound);
    return access;
  }

  access(user: RbacActor, projectId: string): Promise<ProjectAccess> {
    return this.assertAccess(user, projectId);
  }

  /** The projects a user may see, always limited to their organisation. */
  accessibleProjectIds(user: RbacActor): Promise<string[]> {
    return this.rbac.accessibleProjectIds(user);
  }

  async members(projectId: string): Promise<ProjectMember[]> {
    const rows = await this.prisma.projectMember.findMany({
      where: { projectId },
      include: {
        user: { include: { membership: { select: { status: true } } } },
        role: { select: { id: true, key: true, name: true } },
      },
      orderBy: { user: { email: 'asc' } },
    });
    return rows.map((row) => ({
      userId: row.userId,
      email: row.user.email,
      firstName: row.user.firstName,
      lastName: row.user.lastName,
      role: row.role,
      active: row.user.deletedAt === null && row.user.membership?.status === 'active',
      addedAt: row.createdAt,
    }));
  }

  /** Active employees of the project's organisation who are not members yet. */
  async candidates(projectId: string, search?: string): Promise<ProjectCandidate[]> {
    const project = await this.prisma.project.findUniqueOrThrow({
      where: { id: projectId },
      select: { organizationId: true },
    });
    const term = search?.trim();
    const rows = await this.prisma.organizationMember.findMany({
      where: {
        organizationId: project.organizationId,
        status: 'active',
        user: {
          deletedAt: null,
          projectMembers: { none: { projectId } },
          ...(term
            ? {
                OR: [
                  { email: { contains: term, mode: 'insensitive' } },
                  { firstName: { contains: term, mode: 'insensitive' } },
                  { lastName: { contains: term, mode: 'insensitive' } },
                ],
              }
            : {}),
        },
      },
      include: { user: true },
      orderBy: { user: { email: 'asc' } },
      take: 200,
    });
    return rows.map((row) => ({
      userId: row.userId,
      email: row.user.email,
      firstName: row.user.firstName,
      lastName: row.user.lastName,
      department: row.department,
      designation: row.designation,
    }));
  }

  /** Active project roles of the organisation, for the role picker when adding members. */
  async projectRoles(organizationId: string): Promise<Role[]> {
    const rows = await this.prisma.role.findMany({
      where: { organizationId, scope: 'project', isActive: true },
      include: { permissions: { select: { permission: true } } },
      orderBy: [{ isSystem: 'desc' }, { name: 'asc' }],
    });
    return rows.map((row) => ({
      id: row.id,
      key: row.key,
      name: row.name,
      description: row.description,
      scope: row.scope,
      isSystem: row.isSystem,
      isActive: row.isActive,
      permissions: row.permissions.map((item) => item.permission).sort(),
      memberCount: 0,
      invitationCount: 0,
      updatedAt: row.updatedAt,
    }));
  }

  /** Checks a project role can be used in this organisation and returns its permissions. */
  async requireProjectRole(db: Db, organizationId: string, roleId: string) {
    const role = await db.role.findFirst({
      where: { id: roleId, organizationId },
      include: { permissions: { select: { permission: true } } },
    });
    if (!role) throw new BadRequestException(RBAC_MESSAGES.roleNotFound);
    if (role.scope !== 'project') throw new BadRequestException(RBAC_MESSAGES.roleScopeMismatch);
    if (!role.isActive) throw new BadRequestException(RBAC_MESSAGES.roleInactive);
    return { ...role, permissionKeys: role.permissions.map((row) => row.permission) };
  }

  /** Adds several employees with one role, in one transaction. Escalation is refused. */
  async addMembers(
    actor: RbacActor,
    projectId: string,
    userIds: string[],
    roleId: string,
  ): Promise<ProjectMember[]> {
    const organizationId = actor.organization.id;
    const role = await this.requireProjectRole(this.prisma, organizationId, roleId);
    await this.rbac.assertCanGrant(actor, role.permissionKeys, projectId);
    await this.prisma.$transaction(async (tx) => {
      const employees = await tx.organizationMember.findMany({
        where: {
          organizationId,
          userId: { in: userIds },
          status: 'active',
          user: { deletedAt: null },
        },
        select: { userId: true },
      });
      if (employees.length !== userIds.length) {
        throw new BadRequestException(PROJECT_MESSAGES.memberUserInvalid);
      }
      const existing = await tx.projectMember.count({
        where: { projectId, userId: { in: userIds } },
      });
      if (existing > 0) throw new ConflictException(PROJECT_MESSAGES.memberExists);
      await tx.projectMember.createMany({
        data: userIds.map((userId) => ({ projectId, userId, roleId, addedById: actor.id })),
      });
    });
    this.audit.record({
      action: 'ProjectMembers.added',
      userId: actor.id,
      organizationId,
      projectId,
      entityId: projectId,
      statusCode: 201,
      details: { userIds, role: { id: role.id, name: role.name } },
    });
    return this.members(projectId);
  }

  async changeMemberRole(
    actor: RbacActor,
    projectId: string,
    userId: string,
    roleId: string,
  ): Promise<ProjectMember[]> {
    const organizationId = actor.organization.id;
    if (userId === actor.id) throw new ForbiddenException(RBAC_MESSAGES.selfChange);
    const current = await this.prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId } },
      include: { role: { include: { permissions: true } } },
    });
    if (!current) throw new NotFoundException(PROJECT_MESSAGES.memberNotFound);
    const role = await this.requireProjectRole(this.prisma, organizationId, roleId);
    // Both the role taken away and the role given must be within the actor's own permissions.
    await this.rbac.assertCanGrant(
      actor,
      [...role.permissionKeys, ...current.role.permissions.map((row) => row.permission)],
      projectId,
    );
    await this.prisma.projectMember.update({
      where: { projectId_userId: { projectId, userId } },
      data: { roleId },
    });
    this.audit.record({
      action: 'ProjectMembers.roleChanged',
      userId: actor.id,
      organizationId,
      projectId,
      entityId: userId,
      method: 'PATCH',
      statusCode: 200,
      details: {
        before: { id: current.role.id, name: current.role.name },
        after: { id: role.id, name: role.name },
      },
    });
    return this.members(projectId);
  }

  async removeMember(
    actor: RbacActor,
    projectId: string,
    userId: string,
  ): Promise<ProjectMember[]> {
    const current = await this.prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId } },
      include: { role: { include: { permissions: true } } },
    });
    if (!current) throw new NotFoundException(PROJECT_MESSAGES.memberNotFound);
    if (userId !== actor.id) {
      await this.rbac.assertCanGrant(
        actor,
        current.role.permissions.map((row) => row.permission),
        projectId,
      );
    }
    await this.prisma.projectMember.delete({ where: { projectId_userId: { projectId, userId } } });
    this.audit.record({
      action: 'ProjectMembers.removed',
      userId: actor.id,
      organizationId: actor.organization.id,
      projectId,
      entityId: userId,
      method: 'DELETE',
      statusCode: 200,
      details: { role: { id: current.role.id, name: current.role.name } },
    });
    return this.members(projectId);
  }

  /** Makes the creator of a project its Project Administrator, so they keep access to it. */
  async addCreator(
    db: Db,
    organizationId: string,
    projectId: string,
    userId: string,
  ): Promise<void> {
    const role = await db.role.findUniqueOrThrow({
      where: {
        organizationId_scope_key: {
          organizationId,
          scope: 'project',
          key: PROJECT_CREATOR_ROLE_KEY,
        },
      },
      select: { id: true },
    });
    await db.projectMember.upsert({
      where: { projectId_userId: { projectId, userId } },
      create: { projectId, userId, roleId: role.id, addedById: userId },
      update: {},
    });
  }
}

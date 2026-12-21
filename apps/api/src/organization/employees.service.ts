import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { OWNER_ROLE_KEY, RBAC_MESSAGES, USER_MESSAGES } from '@quality-intelligence/shared/tokens';
import type { Employee, EmployeePage, ProjectAssignment } from '@quality-intelligence/shared/types';
import type { z } from 'zod';
import type {
  createEmployeeSchema,
  employeeListQuerySchema,
  updateEmployeeSchema,
} from '@quality-intelligence/shared/types';
import { AuditService } from '../audit/audit.service';
import { BCRYPT_SALT_ROUNDS } from '../common/constants';
import { isUniqueViolation } from '../common/utils/prisma-error.util';
import { PrismaService } from '../prisma/prisma.service';
import { ProjectAccessService } from '../projects/project-access.service';
import { RbacService, employeeStatus, type RbacActor } from '../rbac/rbac.service';

type Db = PrismaService | Prisma.TransactionClient;

export const employeeInclude = {
  user: {
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      deletedAt: true,
      lockedUntil: true,
      lastLoginAt: true,
      projectMembers: {
        select: {
          project: { select: { id: true, name: true, key: true } },
          role: { select: { id: true, key: true, name: true } },
        },
        orderBy: { project: { name: 'asc' } },
      },
      invitationsAccepted: { select: { status: true }, orderBy: { createdAt: 'desc' }, take: 1 },
    },
  },
  role: { select: { id: true, key: true, name: true } },
} satisfies Prisma.OrganizationMemberInclude;

type EmployeeRow = Prisma.OrganizationMemberGetPayload<{ include: typeof employeeInclude }>;

export const toEmployee = (row: EmployeeRow): Employee => ({
  id: row.userId,
  email: row.user.email,
  firstName: row.user.firstName,
  lastName: row.user.lastName,
  employeeId: row.employeeId,
  department: row.department,
  designation: row.designation,
  orgRole: row.role,
  status: employeeStatus(row.user, row),
  invitationStatus: row.user.invitationsAccepted[0]?.status ?? null,
  locked: Boolean(row.user.lockedUntil && row.user.lockedUntil > new Date()),
  lastLoginAt: row.user.lastLoginAt,
  joinedAt: row.joinedAt,
  projects: row.user.projectMembers.map((member) => ({
    projectId: member.project.id,
    projectName: member.project.name,
    projectKey: member.project.key,
    role: member.role,
  })),
});

/**
 * The employee directory of one organisation. Every change checks that the actor holds the
 * permissions they hand out or take away (so an administrator cannot touch an owner), keeps
 * at least one active owner, and refuses changes to the actor's own role or status.
 */
@Injectable()
export class EmployeesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly rbac: RbacService,
    private readonly access: ProjectAccessService,
    private readonly audit: AuditService,
  ) {}

  async list(
    organizationId: string,
    query: z.output<typeof employeeListQuerySchema>,
  ): Promise<EmployeePage> {
    const term = query.search?.trim();
    const where: Prisma.OrganizationMemberWhereInput = {
      organizationId,
      roleId: query.roleId,
      ...(query.status === 'active' ? { status: 'active', user: { deletedAt: null } } : {}),
      ...(query.status === 'suspended' ? { status: 'suspended', user: { deletedAt: null } } : {}),
      ...(query.status === 'deactivated' ? { user: { deletedAt: { not: null } } } : {}),
      ...(query.status === 'invited' ? { userId: { in: [] } } : {}),
      AND: [
        query.projectId
          ? { user: { projectMembers: { some: { projectId: query.projectId } } } }
          : {},
        term
          ? {
              OR: [
                { employeeId: { contains: term, mode: 'insensitive' } },
                { department: { contains: term, mode: 'insensitive' } },
                { designation: { contains: term, mode: 'insensitive' } },
                { user: { email: { contains: term, mode: 'insensitive' } } },
                { user: { firstName: { contains: term, mode: 'insensitive' } } },
                { user: { lastName: { contains: term, mode: 'insensitive' } } },
              ],
            }
          : {},
      ],
    };
    const [total, rows] = await this.prisma.$transaction([
      this.prisma.organizationMember.count({ where }),
      this.prisma.organizationMember.findMany({
        where,
        include: employeeInclude,
        orderBy: [
          { user: { deletedAt: { sort: 'asc', nulls: 'first' } } },
          { user: { email: 'asc' } },
        ],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
    ]);
    return { items: rows.map(toEmployee), total, page: query.page, pageSize: query.pageSize };
  }

  async get(organizationId: string, userId: string): Promise<Employee> {
    return toEmployee(await this.find(this.prisma, organizationId, userId));
  }

  /** Adds an employee with a password the administrator hands over (invite is the other way). */
  async create(actor: RbacActor, input: z.output<typeof createEmployeeSchema>): Promise<Employee> {
    const organizationId = actor.organization.id;
    const role = await this.requireOrgRole(this.prisma, organizationId, input.orgRoleId);
    await this.rbac.assertCanGrant(actor, role.permissionKeys);
    await this.checkAssignments(actor, input.projects);
    const passwordHash = await bcrypt.hash(input.password, BCRYPT_SALT_ROUNDS);
    const userId = await this.prisma
      .$transaction(async (tx) => {
        if (await tx.user.findUnique({ where: { email: input.email }, select: { id: true } })) {
          throw new ConflictException(RBAC_MESSAGES.emailInOtherOrganization);
        }
        const user = await tx.user.create({
          data: {
            email: input.email,
            firstName: input.firstName,
            lastName: input.lastName,
            passwordHash,
          },
        });
        await tx.organizationMember.create({
          data: {
            organizationId,
            userId: user.id,
            roleId: role.id,
            employeeId: input.employeeId ?? null,
            department: input.department ?? null,
            designation: input.designation ?? null,
          },
        });
        if (input.projects.length) {
          await tx.projectMember.createMany({
            data: input.projects.map((item) => ({
              projectId: item.projectId,
              userId: user.id,
              roleId: item.roleId,
              addedById: actor.id,
            })),
          });
        }
        return user.id;
      })
      .catch(this.uniqueConflict);
    this.record(actor, 'Employees.created', userId, 201, {
      email: input.email,
      orgRole: { id: role.id, name: role.name },
      projects: input.projects,
    });
    return this.get(organizationId, userId);
  }

  async update(
    actor: RbacActor,
    userId: string,
    input: z.output<typeof updateEmployeeSchema>,
  ): Promise<Employee> {
    const organizationId = actor.organization.id;
    const current = await this.find(this.prisma, organizationId, userId);
    const changingRole = input.orgRoleId !== undefined && input.orgRoleId !== current.roleId;
    let newRole: { id: string; name: string } | null = null;
    if (changingRole) {
      if (userId === actor.id) throw new ForbiddenException(RBAC_MESSAGES.selfChange);
      const role = await this.requireOrgRole(this.prisma, organizationId, input.orgRoleId!);
      await this.assertCanManage(actor, current.roleId, role.permissionKeys);
      if (current.role.key === OWNER_ROLE_KEY && role.key !== OWNER_ROLE_KEY) {
        await this.assertAnotherOwner(organizationId, userId);
      }
      newRole = role;
    } else if (userId !== actor.id) {
      await this.assertCanManage(actor, current.roleId);
    }
    await this.prisma
      .$transaction(async (tx) => {
        await tx.user.update({
          where: { id: userId },
          data: { firstName: input.firstName, lastName: input.lastName },
        });
        await tx.organizationMember.update({
          where: { userId },
          data: {
            roleId: newRole?.id,
            employeeId: input.employeeId,
            department: input.department,
            designation: input.designation,
          },
        });
      })
      .catch(this.uniqueConflict);
    const after = await this.get(organizationId, userId);
    this.record(actor, newRole ? 'Employees.roleChanged' : 'Employees.updated', userId, 200, {
      before: {
        firstName: current.user.firstName,
        lastName: current.user.lastName,
        employeeId: current.employeeId,
        department: current.department,
        designation: current.designation,
        orgRole: current.role.name,
      },
      after: {
        firstName: after.firstName,
        lastName: after.lastName,
        employeeId: after.employeeId,
        department: after.department,
        designation: after.designation,
        orgRole: after.orgRole.name,
      },
    });
    return after;
  }

  /** Adds the employee to projects, or changes their role where they are already a member. */
  async assignProjects(
    actor: RbacActor,
    userId: string,
    assignments: ProjectAssignment[],
  ): Promise<Employee> {
    const organizationId = actor.organization.id;
    const current = await this.find(this.prisma, organizationId, userId);
    if (employeeStatus(current.user, current) !== 'active') {
      throw new BadRequestException(RBAC_MESSAGES.employeeInactive);
    }
    if (userId === actor.id) throw new ForbiddenException(RBAC_MESSAGES.selfChange);
    await this.checkAssignments(actor, assignments);
    const before = current.user.projectMembers.map((member) => ({
      projectId: member.project.id,
      role: member.role.name,
    }));
    // Taking away someone's existing project role is also limited to what the actor holds.
    for (const item of assignments) {
      const existing = await this.prisma.projectMember.findUnique({
        where: { projectId_userId: { projectId: item.projectId, userId } },
        include: { role: { include: { permissions: true } } },
      });
      if (existing) {
        await this.rbac.assertCanGrant(
          actor,
          existing.role.permissions.map((row) => row.permission),
          item.projectId,
        );
      }
    }
    await this.prisma.$transaction(async (tx) => {
      for (const item of assignments) {
        await tx.projectMember.upsert({
          where: { projectId_userId: { projectId: item.projectId, userId } },
          create: { projectId: item.projectId, userId, roleId: item.roleId, addedById: actor.id },
          update: { roleId: item.roleId },
        });
      }
    });
    this.record(actor, 'Employees.projectsAssigned', userId, 200, {
      before,
      assignments: assignments.map((item) => ({ ...item })),
    });
    return this.get(organizationId, userId);
  }

  async removeFromProject(actor: RbacActor, userId: string, projectId: string): Promise<Employee> {
    const organizationId = actor.organization.id;
    await this.find(this.prisma, organizationId, userId);
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, organizationId },
      select: { id: true },
    });
    if (!project) throw new NotFoundException(RBAC_MESSAGES.memberProjectNotFound);
    await this.access.removeMember(actor, projectId, userId);
    return this.get(organizationId, userId);
  }

  /** Suspension blocks sign-in and API tokens at once; reactivate with activate. */
  async suspend(actor: RbacActor, userId: string): Promise<Employee> {
    const current = await this.guardStatusChange(actor, userId);
    await this.prisma.$transaction([
      this.prisma.organizationMember.update({ where: { userId }, data: { status: 'suspended' } }),
      ...this.revokeSessions(userId),
    ]);
    this.record(actor, 'Employees.suspended', userId, 200, { orgRole: current.role.name });
    return this.get(actor.organization.id, userId);
  }

  /** Lifts a suspension or a deactivation. */
  async activate(actor: RbacActor, userId: string): Promise<Employee> {
    const organizationId = actor.organization.id;
    const current = await this.find(this.prisma, organizationId, userId);
    if (userId === actor.id) throw new ForbiddenException(RBAC_MESSAGES.selfChange);
    await this.assertCanManage(actor, current.roleId);
    await this.prisma.$transaction([
      this.prisma.organizationMember.update({ where: { userId }, data: { status: 'active' } }),
      this.prisma.user.update({
        where: { id: userId },
        data: { deletedAt: null, failedLoginCount: 0, lockedUntil: null },
      }),
    ]);
    this.record(actor, 'Employees.activated', userId, 200, {
      before: employeeStatus(current.user, current),
    });
    return this.get(organizationId, userId);
  }

  /** Deactivates the account: signs out everywhere and revokes API tokens. Memberships stay. */
  async deactivate(actor: RbacActor, userId: string): Promise<Employee> {
    const current = await this.guardStatusChange(actor, userId);
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: userId }, data: { deletedAt: new Date() } }),
      ...this.revokeSessions(userId),
    ]);
    this.record(actor, 'Employees.deactivated', userId, 200, { orgRole: current.role.name });
    return this.get(actor.organization.id, userId);
  }

  /**
   * Removes the employee from the organisation and all its projects. The account is closed and
   * its email released (so the person can be invited again); audit history keeps the user id.
   */
  async remove(actor: RbacActor, userId: string): Promise<void> {
    const current = await this.guardStatusChange(actor, userId);
    await this.prisma.$transaction([
      this.prisma.projectMember.deleteMany({ where: { userId } }),
      this.prisma.organizationMember.delete({ where: { userId } }),
      ...this.revokeSessions(userId),
      this.prisma.user.update({
        where: { id: userId },
        data: {
          deletedAt: new Date(),
          email: `removed+${userId}@users.invalid`,
          firstName: 'Removed',
          lastName: 'user',
          passwordHash: '!',
        },
      }),
    ]);
    this.record(actor, 'Employees.removed', userId, 200, {
      email: current.user.email,
      orgRole: current.role.name,
      projects: current.user.projectMembers.map((member) => member.project.name),
    });
  }

  async resetPassword(actor: RbacActor, userId: string, password: string): Promise<Employee> {
    const organizationId = actor.organization.id;
    const current = await this.find(this.prisma, organizationId, userId);
    if (userId !== actor.id) await this.assertCanManage(actor, current.roleId);
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: {
          passwordHash: await bcrypt.hash(password, BCRYPT_SALT_ROUNDS),
          failedLoginCount: 0,
          lockedUntil: null,
        },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
    this.record(actor, 'Employees.passwordReset', userId, 200, {});
    return this.get(organizationId, userId);
  }

  // ------------------------------------------------------------------ helpers

  async requireOrgRole(db: Db, organizationId: string, roleId: string) {
    const role = await db.role.findFirst({
      where: { id: roleId, organizationId },
      include: { permissions: { select: { permission: true } } },
    });
    if (!role) throw new BadRequestException(RBAC_MESSAGES.roleNotFound);
    if (role.scope !== 'organization')
      throw new BadRequestException(RBAC_MESSAGES.roleScopeMismatch);
    if (!role.isActive) throw new BadRequestException(RBAC_MESSAGES.roleInactive);
    return { ...role, permissionKeys: role.permissions.map((row) => row.permission) };
  }

  /** Every project must be in the organisation, every role a usable project role, no escalation. */
  async checkAssignments(actor: RbacActor, assignments: ProjectAssignment[]): Promise<void> {
    if (!assignments.length) return;
    const organizationId = actor.organization.id;
    const projects = await this.prisma.project.count({
      where: { organizationId, id: { in: assignments.map((item) => item.projectId) } },
    });
    if (projects !== assignments.length) {
      throw new BadRequestException(RBAC_MESSAGES.projectNotInOrganization);
    }
    for (const item of assignments) {
      const role = await this.access.requireProjectRole(this.prisma, organizationId, item.roleId);
      await this.rbac.assertCanGrant(actor, role.permissionKeys, item.projectId);
    }
  }

  private async find(db: Db, organizationId: string, userId: string): Promise<EmployeeRow> {
    const row = await db.organizationMember.findFirst({
      where: { organizationId, userId },
      include: employeeInclude,
    });
    if (!row) throw new NotFoundException(RBAC_MESSAGES.employeeNotFound);
    return row;
  }

  /** The actor must hold every permission of the employee's current role (and of a new one). */
  private async assertCanManage(actor: RbacActor, currentRoleId: string, extra: string[] = []) {
    const current = await this.prisma.rolePermission.findMany({
      where: { roleId: currentRoleId },
      select: { permission: true },
    });
    await this.rbac.assertCanGrant(actor, [...current.map((row) => row.permission), ...extra]);
  }

  private async guardStatusChange(actor: RbacActor, userId: string): Promise<EmployeeRow> {
    if (userId === actor.id) throw new ForbiddenException(RBAC_MESSAGES.selfChange);
    const current = await this.find(this.prisma, actor.organization.id, userId);
    await this.assertCanManage(actor, current.roleId);
    if (current.role.key === OWNER_ROLE_KEY) {
      await this.assertAnotherOwner(actor.organization.id, userId);
    }
    return current;
  }

  private async assertAnotherOwner(organizationId: string, userId: string): Promise<void> {
    const owners = await this.prisma.organizationMember.count({
      where: {
        organizationId,
        userId: { not: userId },
        status: 'active',
        role: { key: OWNER_ROLE_KEY, scope: 'organization' },
        user: { deletedAt: null },
      },
    });
    if (owners === 0) throw new BadRequestException(RBAC_MESSAGES.lastOwner);
  }

  private revokeSessions(userId: string) {
    const now = new Date();
    return [
      this.prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      }),
      this.prisma.apiToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      }),
    ];
  }

  private uniqueConflict = (error: unknown): never => {
    if (isUniqueViolation(error)) {
      const target = String((error as { meta?: { target?: unknown } }).meta?.target ?? '');
      throw new ConflictException(
        target.includes('employee_id') ? RBAC_MESSAGES.employeeIdTaken : USER_MESSAGES.emailTaken,
      );
    }
    throw error;
  };

  private record(
    actor: RbacActor,
    action: string,
    userId: string,
    statusCode: number,
    details: Prisma.InputJsonValue,
  ) {
    this.audit.record({
      action,
      userId: actor.id,
      organizationId: actor.organization.id,
      entityId: userId,
      statusCode,
      details,
    });
  }
}

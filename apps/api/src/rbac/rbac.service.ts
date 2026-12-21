import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  ACCESS_ALL_PROJECTS,
  PERMISSION_CATALOG,
  PROJECT_MESSAGES,
  PROJECT_PERMISSIONS,
  RBAC_MESSAGES,
  isPermissionKey,
  type EmployeeStatus,
  type PermissionKey,
} from '@quality-intelligence/shared/tokens';
import type {
  AccessCheckResult,
  EffectiveAccess,
  ProjectAccess,
  ProjectPermissionSet,
  UserProfile,
} from '@quality-intelligence/shared/types';
import { PrismaService } from '../prisma/prisma.service';

/** Provider-specific permissions for integrations and for sending defects to trackers. */
export const PROVIDER_MANAGE_PERMISSION: Record<'github' | 'azure_devops', PermissionKey> = {
  github: 'github:manage',
  azure_devops: 'azure-devops:manage',
};
export const DEFECT_SUBMIT_PERMISSION: Record<'github' | 'azure_devops', PermissionKey> = {
  github: 'defects:submit-to-github',
  azure_devops: 'defects:submit-to-azure-devops',
};

/** The minimum a permission check needs; a full UserProfile satisfies it. */
export type RbacActor = Pick<UserProfile, 'id' | 'organization' | 'permissions'>;

const roleRefSelect = { id: true, key: true, name: true, isActive: true } as const;

/**
 * In an archived project only these non-view permissions survive, so that someone who
 * manages the project can still reopen or delete it.
 */
const ARCHIVED_PROJECT_PERMISSIONS: readonly PermissionKey[] = [
  'projects:edit',
  'projects:delete',
  'projects:manage-members',
  'projects:manage-settings',
];

const profileSelect = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  isPlatformAdmin: true,
  deletedAt: true,
  membership: {
    select: {
      status: true,
      organization: { select: { id: true, name: true, slug: true, logoUrl: true } },
      role: { select: { ...roleRefSelect, permissions: { select: { permission: true } } } },
    },
  },
} satisfies Prisma.UserSelect;

type ProfileRow = Prisma.UserGetPayload<{ select: typeof profileSelect }>;

const rolePermissions = (role: {
  isActive: boolean;
  permissions: { permission: string }[];
}): PermissionKey[] =>
  role.isActive ? role.permissions.map((row) => row.permission).filter(isPermissionKey) : [];

export const employeeStatus = (
  user: { deletedAt: Date | null },
  member: { status: 'active' | 'suspended' } | null,
): EmployeeStatus => {
  if (user.deletedAt) return 'deactivated';
  if (!member || member.status === 'suspended') return 'suspended';
  return 'active';
};

/**
 * Central authorisation. Permissions are read from the database on every request, so a
 * role change, suspension or deactivation takes effect on the very next call.
 *
 * Precedence (deny by default):
 * 1. The account must be active and an active member of an organisation.
 * 2. Organisation permissions come from the member's organisation role (none if the role is
 *    deactivated).
 * 3. A project must belong to the member's organisation; otherwise it does not exist for them.
 * 4. The organisation permission projects:access-all grants every project permission.
 * 5. Otherwise project permissions come only from the member's role in that project.
 * 6. In an archived project only view permissions and project management remain.
 */
@Injectable()
export class RbacService {
  constructor(private readonly prisma: PrismaService) {}

  /** Loads the signed-in user; null when the account, membership or organisation is unusable. */
  async loadProfile(userId: string): Promise<UserProfile | null> {
    const row = await this.prisma.user.findUnique({ where: { id: userId }, select: profileSelect });
    return row ? this.toProfile(row) : null;
  }

  toProfile(row: ProfileRow): UserProfile | null {
    const member = row.membership;
    if (row.deletedAt || !member || member.status !== 'active') return null;
    return {
      id: row.id,
      email: row.email,
      firstName: row.firstName,
      lastName: row.lastName,
      isPlatformAdmin: row.isPlatformAdmin,
      organization: member.organization,
      orgRole: { id: member.role.id, key: member.role.key, name: member.role.name },
      permissions: rolePermissions(member.role),
    };
  }

  hasOrgPermission(actor: Pick<RbacActor, 'permissions'>, permission: PermissionKey): boolean {
    return actor.permissions.includes(permission);
  }

  /** The actor's access to one project, or null when the project is not visible to them. */
  async projectAccess(actor: RbacActor, projectId: string): Promise<ProjectAccess | null> {
    const project = await this.prisma.project.findFirst({
      where: { id: projectId, organizationId: actor.organization.id },
      select: {
        id: true,
        status: true,
        members: {
          where: { userId: actor.id },
          select: {
            role: { select: { ...roleRefSelect, permissions: { select: { permission: true } } } },
          },
        },
      },
    });
    if (!project) return null;
    const membership = project.members[0];
    const viaOrganization = actor.permissions.includes(ACCESS_ALL_PROJECTS);
    let permissions: PermissionKey[];
    if (viaOrganization) permissions = [...PROJECT_PERMISSIONS];
    else if (membership) {
      permissions = rolePermissions(membership.role).filter(
        (key) => PERMISSION_CATALOG[key].scope === 'project',
      );
    } else return null;
    if (project.status === 'archived') {
      permissions = permissions.filter(
        (key) => key.endsWith(':view') || ARCHIVED_PROJECT_PERMISSIONS.includes(key),
      );
    }
    if (!permissions.includes('projects:view')) return null;
    const role = membership
      ? { id: membership.role.id, key: membership.role.key, name: membership.role.name }
      : null;
    return { projectId: project.id, role, viaOrganization, permissions };
  }

  async can(
    actor: RbacActor,
    permission: PermissionKey,
    projectId?: string | null,
  ): Promise<boolean> {
    if (PERMISSION_CATALOG[permission].scope === 'organization') {
      return this.hasOrgPermission(actor, permission);
    }
    if (!projectId) return false;
    const access = await this.projectAccess(actor, projectId);
    return Boolean(access?.permissions.includes(permission));
  }

  /**
   * Throws 404 when the project is not visible (so its existence is not revealed) and 403 when
   * it is visible but the permission is missing.
   */
  async assert(
    actor: RbacActor,
    permission: PermissionKey,
    projectId?: string | null,
  ): Promise<void> {
    if (PERMISSION_CATALOG[permission].scope === 'organization') {
      if (!this.hasOrgPermission(actor, permission))
        throw new ForbiddenException(RBAC_MESSAGES.forbidden);
      return;
    }
    if (!projectId) throw new ForbiddenException(RBAC_MESSAGES.forbidden);
    const access = await this.projectAccess(actor, projectId);
    if (!access) throw new NotFoundException(PROJECT_MESSAGES.projectNotFound);
    if (!access.permissions.includes(permission))
      throw new ForbiddenException(RBAC_MESSAGES.forbidden);
  }

  /** Projects the actor can open, always limited to their organisation. */
  async accessibleProjectIds(actor: RbacActor): Promise<string[]> {
    if (actor.permissions.includes(ACCESS_ALL_PROJECTS)) {
      const rows = await this.prisma.project.findMany({
        where: { organizationId: actor.organization.id },
        select: { id: true },
      });
      return rows.map((row) => row.id);
    }
    const rows = await this.prisma.projectMember.findMany({
      where: {
        userId: actor.id,
        project: { organizationId: actor.organization.id },
        role: { isActive: true, permissions: { some: { permission: 'projects:view' } } },
      },
      select: { projectId: true },
    });
    return rows.map((row) => row.projectId);
  }

  /** Every permission an employee holds, for the access summary screens. */
  async effectiveAccess(organizationId: string, userId: string): Promise<EffectiveAccess> {
    const row = await this.prisma.user.findFirst({
      where: { id: userId, membership: { organizationId } },
      select: profileSelect,
    });
    if (!row?.membership) throw new NotFoundException(RBAC_MESSAGES.employeeNotFound);
    const status = employeeStatus(row, row.membership);
    const orgPermissions = status === 'active' ? rolePermissions(row.membership.role) : [];
    const actor: RbacActor = {
      id: row.id,
      organization: row.membership.organization,
      permissions: orgPermissions,
    };
    const projects = await this.prisma.project.findMany({
      where: orgPermissions.includes(ACCESS_ALL_PROJECTS)
        ? { organizationId }
        : { organizationId, members: { some: { userId } } },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
    const sets: ProjectPermissionSet[] = [];
    for (const project of projects) {
      const access = status === 'active' ? await this.projectAccess(actor, project.id) : null;
      const membership = await this.prisma.projectMember.findUnique({
        where: { projectId_userId: { projectId: project.id, userId } },
        select: { role: { select: { id: true, key: true, name: true } } },
      });
      sets.push({
        projectId: project.id,
        projectName: project.name,
        role: membership?.role ?? null,
        viaOrganization: access?.viaOrganization ?? false,
        permissions: access?.permissions ?? [],
      });
    }
    return {
      userId,
      status,
      orgRole: {
        id: row.membership.role.id,
        key: row.membership.role.key,
        name: row.membership.role.name,
      },
      organization: orgPermissions,
      projects: sets,
    };
  }

  /** Answers "can this employee do X (in project Y)?" with the reason, for the access checker. */
  async explain(
    organizationId: string,
    userId: string,
    permission: string,
    projectId?: string,
  ): Promise<AccessCheckResult> {
    if (!isPermissionKey(permission))
      return { allowed: false, reason: RBAC_MESSAGES.unknownPermission };
    const access = await this.effectiveAccess(organizationId, userId);
    if (access.status !== 'active') {
      return {
        allowed: false,
        reason: `The employee is ${access.status}, so they have no access.`,
      };
    }
    const definition = PERMISSION_CATALOG[permission];
    if (definition.scope === 'organization') {
      return access.organization.includes(permission)
        ? { allowed: true, reason: `Granted by the organisation role ${access.orgRole.name}.` }
        : {
            allowed: false,
            reason: `The organisation role ${access.orgRole.name} does not include it.`,
          };
    }
    if (!projectId)
      return { allowed: false, reason: 'This is a project permission. Pick a project.' };
    const project = access.projects.find((item) => item.projectId === projectId);
    if (!project || project.permissions.length === 0) {
      return { allowed: false, reason: 'The employee has no access to this project.' };
    }
    if (!project.permissions.includes(permission)) {
      return {
        allowed: false,
        reason: project.role
          ? `The project role ${project.role.name} does not include it.`
          : 'Not included in their project access.',
      };
    }
    return {
      allowed: true,
      reason: project.viaOrganization
        ? `Granted to every project by the organisation role ${access.orgRole.name}.`
        : `Granted by the project role ${project.role?.name ?? ''}.`,
    };
  }

  /**
   * Privilege escalation guard: an actor may only grant a set of permissions they hold
   * themselves, at the scope where they grant them.
   */
  async assertCanGrant(
    actor: RbacActor,
    permissions: readonly string[],
    projectId?: string | null,
  ): Promise<void> {
    const keys = permissions.filter(isPermissionKey);
    const orgKeys = keys.filter((key) => PERMISSION_CATALOG[key].scope === 'organization');
    if (orgKeys.some((key) => !actor.permissions.includes(key))) {
      throw new ForbiddenException(RBAC_MESSAGES.escalation);
    }
    const projectKeys = keys.filter((key) => PERMISSION_CATALOG[key].scope === 'project');
    if (projectKeys.length === 0 || actor.permissions.includes(ACCESS_ALL_PROJECTS)) return;
    if (!projectId) throw new ForbiddenException(RBAC_MESSAGES.escalation);
    const access = await this.projectAccess(actor, projectId);
    if (!access || projectKeys.some((key) => !access.permissions.includes(key))) {
      throw new ForbiddenException(RBAC_MESSAGES.escalation);
    }
  }
}

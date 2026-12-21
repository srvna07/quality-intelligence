import { ConflictException, Injectable } from '@nestjs/common';
import type { Organization as OrganizationRow, Prisma } from '@prisma/client';
import {
  PERMISSION_CATALOG,
  PERMISSION_KEYS,
  RBAC_MESSAGES,
} from '@quality-intelligence/shared/tokens';
import {
  organizationSettingsSchema,
  type Organization,
  type OrganizationSettings,
  type OrganizationSummary,
  type OrganizationUpdateInput,
  type PermissionEntry,
} from '@quality-intelligence/shared/types';
import { AuditService } from '../audit/audit.service';
import { getConfig } from '../common/config/env.config';
import { isUniqueViolation } from '../common/utils/prisma-error.util';
import { toSlug } from '../common/utils/slug.util';
import { PrismaService } from '../prisma/prisma.service';
import { syncSystemRoles } from '../rbac/system-roles';

type Db = PrismaService | Prisma.TransactionClient;

export const readSettings = (value: unknown): OrganizationSettings => {
  const parsed = organizationSettingsSchema.safeParse(value ?? {});
  return parsed.success
    ? parsed.data
    : organizationSettingsSchema.parse({ invitationTtlHours: getConfig().INVITATION_TTL_HOURS });
};

export const toOrganization = (row: OrganizationRow): Organization => ({
  id: row.id,
  name: row.name,
  slug: row.slug,
  logoUrl: row.logoUrl,
  description: row.description,
  website: row.website,
  settings: readSettings(row.settings),
  createdAt: row.createdAt,
});

const personName = (user: { firstName: string; lastName: string }) =>
  `${user.firstName} ${user.lastName}`.trim();

@Injectable()
export class OrganizationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async get(organizationId: string): Promise<Organization> {
    return toOrganization(
      await this.prisma.organization.findUniqueOrThrow({ where: { id: organizationId } }),
    );
  }

  async update(
    organizationId: string,
    actorId: string,
    input: OrganizationUpdateInput,
  ): Promise<Organization> {
    const before = await this.get(organizationId);
    const settings = input.settings ? { ...before.settings, ...input.settings } : undefined;
    const row = await this.prisma.organization.update({
      where: { id: organizationId },
      data: {
        name: input.name,
        logoUrl: input.logoUrl,
        description: input.description,
        website: input.website,
        settings: settings ? (organizationSettingsSchema.parse(settings) as object) : undefined,
      },
    });
    const after = toOrganization(row);
    this.audit.record({
      action: 'Organization.updated',
      userId: actorId,
      organizationId,
      entityId: organizationId,
      method: 'PATCH',
      statusCode: 200,
      details: {
        before: {
          name: before.name,
          logoUrl: before.logoUrl,
          website: before.website,
          settings: before.settings,
        },
        after: {
          name: after.name,
          logoUrl: after.logoUrl,
          website: after.website,
          settings: after.settings,
        },
      },
    });
    return after;
  }

  async summary(organizationId: string): Promise<OrganizationSummary> {
    const [organization, members, pendingInvitations, projects, roles, emailConfigured] =
      await Promise.all([
        this.get(organizationId),
        this.prisma.organizationMember.findMany({
          where: { organizationId },
          select: {
            status: true,
            role: { select: { key: true, isSystem: true } },
            user: {
              select: { id: true, email: true, firstName: true, lastName: true, deletedAt: true },
            },
          },
        }),
        this.prisma.invitation.count({
          where: { organizationId, status: 'pending', expiresAt: { gt: new Date() } },
        }),
        this.prisma.project.count({ where: { organizationId } }),
        this.prisma.role.count({ where: { organizationId } }),
        this.prisma.emailSettings.count({ where: { organizationId } }),
      ]);
    const employees = { active: 0, suspended: 0, deactivated: 0 };
    for (const member of members) {
      if (member.user.deletedAt) employees.deactivated += 1;
      else if (member.status === 'suspended') employees.suspended += 1;
      else employees.active += 1;
    }
    const withRole = (key: string) =>
      members
        .filter(
          (member) => member.role.isSystem && member.role.key === key && !member.user.deletedAt,
        )
        .map((member) => ({
          id: member.user.id,
          name: personName(member.user),
          email: member.user.email,
        }));
    return {
      organization,
      employees,
      pendingInvitations,
      projects,
      roles,
      owners: withRole('org-owner'),
      administrators: withRole('org-admin'),
      emailConfigured: emailConfigured > 0,
    };
  }

  permissionCatalog(): PermissionEntry[] {
    return PERMISSION_KEYS.map((key) => ({ key, ...PERMISSION_CATALOG[key] }));
  }

  /**
   * Creates an organisation with its system roles and makes the given user its owner. Used for
   * new tenants and by the seed; one organisation per user.
   */
  async create(db: Db, name: string, ownerUserId: string): Promise<OrganizationRow> {
    const base = toSlug(name) || 'organisation';
    let slug = base;
    for (let suffix = 2; (await db.organization.count({ where: { slug } })) > 0; suffix += 1) {
      slug = `${base}-${suffix}`;
    }
    try {
      const organization = await db.organization.create({
        data: {
          name,
          slug,
          settings: { invitationTtlHours: getConfig().INVITATION_TTL_HOURS },
        },
      });
      await syncSystemRoles(db, organization.id);
      const owner = await db.role.findUniqueOrThrow({
        where: {
          organizationId_scope_key: {
            organizationId: organization.id,
            scope: 'organization',
            key: 'org-owner',
          },
        },
      });
      await db.organizationMember.create({
        data: { organizationId: organization.id, userId: ownerUserId, roleId: owner.id },
      });
      return organization;
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException(RBAC_MESSAGES.orgSlugTaken);
      throw error;
    }
  }
}

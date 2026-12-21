import {
  BadRequestException,
  ConflictException,
  GoneException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { RBAC_MESSAGES } from '@quality-intelligence/shared/tokens';
import type {
  Invitation,
  InvitationPreview,
  InvitationSendResult,
} from '@quality-intelligence/shared/types';
import type { z } from 'zod';
import type {
  acceptInvitationSchema,
  createInvitationSchema,
  invitationListQuerySchema,
} from '@quality-intelligence/shared/types';
import { AuditService } from '../audit/audit.service';
import { getConfig } from '../common/config/env.config';
import { BCRYPT_SALT_ROUNDS, HOUR_MS } from '../common/constants';
import { isUniqueViolation } from '../common/utils/prisma-error.util';
import { generateToken, hashToken } from '../common/utils/token.util';
import { PrismaService } from '../prisma/prisma.service';
import { RbacService, type RbacActor } from '../rbac/rbac.service';
import { EmailService } from './email.service';
import { EmployeesService } from './employees.service';
import { buildInvitationEmail } from './invitation-email';
import { readSettings } from './organization.service';

const TOKEN_BYTES = 32;

const invitationInclude = {
  orgRole: { select: { id: true, key: true, name: true } },
  projects: {
    include: {
      project: { select: { id: true, name: true } },
      role: { select: { id: true, key: true, name: true } },
    },
  },
  invitedBy: { select: { id: true, email: true, firstName: true, lastName: true } },
  deliveries: { orderBy: { createdAt: 'desc' as const }, take: 1 },
} satisfies Prisma.InvitationInclude;

type InvitationRow = Prisma.InvitationGetPayload<{ include: typeof invitationInclude }>;

const personName = (user: { firstName: string; lastName: string }) =>
  `${user.firstName} ${user.lastName}`.trim();

const toInvitation = (row: InvitationRow): Invitation => ({
  id: row.id,
  email: row.email,
  firstName: row.firstName,
  lastName: row.lastName,
  orgRole: row.orgRole,
  projects: row.projects.map((item) => ({
    projectId: item.project.id,
    projectName: item.project.name,
    role: item.role,
  })),
  // A pending invitation past its expiry reads as expired even before the sweep marks it.
  status: row.status === 'pending' && row.expiresAt <= new Date() ? 'expired' : row.status,
  invitedBy: row.invitedBy
    ? { id: row.invitedBy.id, name: personName(row.invitedBy), email: row.invitedBy.email }
    : null,
  expiresAt: row.expiresAt,
  acceptedAt: row.acceptedAt,
  revokedAt: row.revokedAt,
  lastSentAt: row.lastSentAt,
  sendCount: row.sendCount,
  lastDelivery: row.deliveries[0]
    ? {
        status: row.deliveries[0].status,
        error: row.deliveries[0].error,
        at: row.deliveries[0].createdAt,
      }
    : null,
  createdAt: row.createdAt,
});

/** The address invitation links point at: APP_PUBLIC_URL, else the web app's CORS origin. */
export const appPublicUrl = () => getConfig().APP_PUBLIC_URL ?? getConfig().CORS_ORIGIN;

/**
 * Invitation workflow: invite, email, accept. The token is 32 random bytes; only its SHA-256
 * hash is stored, it works once and it expires. Nobody gets organisation or project access
 * until the invitation is accepted, and acceptance happens in one transaction.
 */
@Injectable()
export class InvitationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
    private readonly employees: EmployeesService,
    private readonly rbac: RbacService,
    private readonly audit: AuditService,
  ) {}

  async list(
    organizationId: string,
    query: z.output<typeof invitationListQuerySchema>,
  ): Promise<Invitation[]> {
    await this.sweepExpired(organizationId);
    const term = query.search?.trim();
    const rows = await this.prisma.invitation.findMany({
      where: {
        organizationId,
        status: query.status,
        email: term ? { contains: term, mode: 'insensitive' } : undefined,
      },
      include: invitationInclude,
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    return rows.map(toInvitation);
  }

  async get(organizationId: string, invitationId: string): Promise<Invitation> {
    return toInvitation(await this.find(organizationId, invitationId));
  }

  async create(
    actor: RbacActor,
    input: z.output<typeof createInvitationSchema>,
  ): Promise<InvitationSendResult> {
    const organizationId = actor.organization.id;
    const organization = await this.prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
    });
    const settings = readSettings(organization.settings);
    const domain = input.email.split('@')[1] ?? '';
    if (settings.allowedEmailDomains.length && !settings.allowedEmailDomains.includes(domain)) {
      throw new BadRequestException(
        `Invitations can only go to these domains: ${settings.allowedEmailDomains.join(', ')}.`,
      );
    }
    if (settings.requireProjectOnInvite && input.projects.length === 0) {
      throw new BadRequestException(
        'Your organisation requires at least one project on an invitation.',
      );
    }
    const role = await this.employees.requireOrgRole(this.prisma, organizationId, input.orgRoleId);
    await this.employees.checkAssignments(actor, input.projects);
    await this.rbac.assertCanGrant(actor, role.permissionKeys);
    await this.assertInvitable(organizationId, input.email);
    await this.sweepExpired(organizationId);

    const token = generateToken(TOKEN_BYTES);
    const expiresAt = new Date(Date.now() + settings.invitationTtlHours * HOUR_MS);
    const created = await this.prisma.invitation
      .create({
        data: {
          organizationId,
          email: input.email,
          firstName: input.firstName ?? null,
          lastName: input.lastName ?? null,
          employeeId: input.employeeId ?? null,
          department: input.department ?? null,
          designation: input.designation ?? null,
          orgRoleId: role.id,
          tokenHash: hashToken(token),
          expiresAt,
          invitedById: actor.id,
          projects: {
            create: input.projects.map((item) => ({
              projectId: item.projectId,
              roleId: item.roleId,
            })),
          },
        },
        select: { id: true },
      })
      .catch((error: unknown) => {
        if (isUniqueViolation(error)) throw new ConflictException(RBAC_MESSAGES.invitationPending);
        throw error;
      });
    this.audit.record({
      action: 'Invitations.created',
      userId: actor.id,
      organizationId,
      entityId: created.id,
      statusCode: 201,
      details: {
        email: input.email,
        orgRole: { id: role.id, name: role.name },
        projects: input.projects,
        expiresAt: expiresAt.toISOString(),
      },
    });
    return this.deliver(organizationId, created.id, token);
  }

  /** Sends the invitation again with a new link; the old link stops working. */
  async resend(actor: RbacActor, invitationId: string): Promise<InvitationSendResult> {
    const organizationId = actor.organization.id;
    const current = await this.find(organizationId, invitationId);
    if (current.status !== 'pending' && current.status !== 'expired') {
      throw new BadRequestException(RBAC_MESSAGES.invitationNotPending);
    }
    await this.rbac.assertCanGrant(actor, await this.rolePermissions(current.orgRoleId));
    await this.employees.checkAssignments(
      actor,
      current.projects.map((item) => ({ projectId: item.projectId, roleId: item.roleId })),
    );
    await this.assertInvitable(organizationId, current.email, invitationId);
    const organization = await this.prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
    });
    const token = generateToken(TOKEN_BYTES);
    const expiresAt = new Date(
      Date.now() + readSettings(organization.settings).invitationTtlHours * HOUR_MS,
    );
    await this.prisma.invitation
      .update({
        where: { id: invitationId },
        data: { tokenHash: hashToken(token), expiresAt, status: 'pending' },
      })
      .catch((error: unknown) => {
        if (isUniqueViolation(error)) throw new ConflictException(RBAC_MESSAGES.invitationPending);
        throw error;
      });
    this.audit.record({
      action: 'Invitations.resent',
      userId: actor.id,
      organizationId,
      entityId: invitationId,
      statusCode: 200,
      details: { email: current.email, expiresAt: expiresAt.toISOString() },
    });
    return this.deliver(organizationId, invitationId, token);
  }

  async revoke(actor: RbacActor, invitationId: string): Promise<Invitation> {
    const organizationId = actor.organization.id;
    const current = await this.find(organizationId, invitationId);
    const { count } = await this.prisma.invitation.updateMany({
      where: { id: invitationId, organizationId, status: 'pending' },
      data: { status: 'revoked', revokedAt: new Date() },
    });
    if (count === 0) throw new BadRequestException(RBAC_MESSAGES.invitationNotPending);
    this.audit.record({
      action: 'Invitations.revoked',
      userId: actor.id,
      organizationId,
      entityId: invitationId,
      statusCode: 200,
      details: { email: current.email },
    });
    return this.get(organizationId, invitationId);
  }

  /** What the accept page shows. Reveals nothing unless the token is valid and usable. */
  async preview(token: string): Promise<InvitationPreview> {
    const row = await this.usable(this.prisma, token);
    return {
      organizationName: row.organization.name,
      inviterName: row.invitedBy ? personName(row.invitedBy) : null,
      email: row.email,
      firstName: row.firstName,
      lastName: row.lastName,
      roleName: row.orgRole.name,
      projects: row.projects.map((item) => ({ name: item.project.name, roleName: item.role.name })),
      expiresAt: row.expiresAt,
    };
  }

  /**
   * Accepts an invitation: creates the account and its organisation and project memberships.
   * The status change is conditional, so two requests with the same token cannot both succeed.
   */
  async accept(input: z.output<typeof acceptInvitationSchema>): Promise<{ email: string }> {
    const passwordHash = await bcrypt.hash(input.password, BCRYPT_SALT_ROUNDS);
    const result = await this.prisma
      .$transaction(async (tx) => {
        const row = await this.usable(tx, input.token);
        const claimed = await tx.invitation.updateMany({
          where: { id: row.id, status: 'pending', expiresAt: { gt: new Date() } },
          data: { status: 'accepted', acceptedAt: new Date() },
        });
        if (claimed.count !== 1) throw new ConflictException(RBAC_MESSAGES.invitationUsed);
        if (await tx.user.findUnique({ where: { email: row.email }, select: { id: true } })) {
          throw new ConflictException(RBAC_MESSAGES.emailInOtherOrganization);
        }
        if (!row.orgRole.isActive || row.projects.some((item) => !item.role.isActive)) {
          throw new BadRequestException(RBAC_MESSAGES.roleInactive);
        }
        const user = await tx.user.create({
          data: {
            email: row.email,
            firstName: input.firstName,
            lastName: input.lastName,
            passwordHash,
          },
        });
        await tx.organizationMember.create({
          data: {
            organizationId: row.organizationId,
            userId: user.id,
            roleId: row.orgRoleId,
            employeeId: row.employeeId,
            department: row.department,
            designation: row.designation,
          },
        });
        if (row.projects.length) {
          await tx.projectMember.createMany({
            data: row.projects.map((item) => ({
              projectId: item.projectId,
              userId: user.id,
              roleId: item.roleId,
              addedById: row.invitedById,
            })),
          });
        }
        await tx.invitation.update({ where: { id: row.id }, data: { acceptedById: user.id } });
        return {
          userId: user.id,
          invitationId: row.id,
          organizationId: row.organizationId,
          email: row.email,
        };
      })
      .catch((error: unknown) => {
        if (isUniqueViolation(error)) throw new ConflictException(RBAC_MESSAGES.employeeIdTaken);
        throw error;
      });
    this.audit.record({
      action: 'Invitations.accepted',
      userId: result.userId,
      organizationId: result.organizationId,
      entityId: result.invitationId,
      statusCode: 201,
      details: { email: result.email },
    });
    return { email: result.email };
  }

  // ------------------------------------------------------------------ helpers

  private async deliver(
    organizationId: string,
    invitationId: string,
    token: string,
  ): Promise<InvitationSendResult> {
    const row = await this.prisma.invitation.findUniqueOrThrow({
      where: { id: invitationId },
      include: { ...invitationInclude, organization: { select: { name: true } } },
    });
    const message = buildInvitationEmail({
      appUrl: appPublicUrl(),
      token,
      organizationName: row.organization.name,
      inviterName: row.invitedBy ? personName(row.invitedBy) : null,
      recipientName: row.firstName,
      roleName: row.orgRole.name,
      projects: row.projects.map((item) => ({ name: item.project.name, roleName: item.role.name })),
      expiresAt: row.expiresAt,
    });
    const outcome = await this.email.send(organizationId, {
      to: row.email,
      subject: message.subject,
      text: message.text,
      html: message.html,
      kind: 'invitation',
      invitationId,
    });
    await this.prisma.invitation.update({
      where: { id: invitationId },
      data: {
        sendCount: { increment: 1 },
        ...(outcome.delivered ? { lastSentAt: new Date() } : {}),
      },
    });
    return {
      invitation: await this.get(organizationId, invitationId),
      delivered: outcome.delivered,
      deliveryError: outcome.error,
    };
  }

  private async usable(db: PrismaService | Prisma.TransactionClient, token: string) {
    const row = await db.invitation.findUnique({
      where: { tokenHash: hashToken(token) },
      include: {
        organization: { select: { name: true } },
        orgRole: { select: { id: true, name: true, isActive: true } },
        invitedBy: { select: { firstName: true, lastName: true } },
        projects: {
          include: {
            project: { select: { name: true } },
            role: { select: { name: true, isActive: true } },
          },
        },
      },
    });
    if (!row) throw new NotFoundException(RBAC_MESSAGES.invitationInvalid);
    if (row.status === 'accepted') throw new ConflictException(RBAC_MESSAGES.invitationUsed);
    if (row.status === 'revoked') throw new GoneException(RBAC_MESSAGES.invitationRevoked);
    if (row.status === 'expired' || row.expiresAt <= new Date()) {
      throw new GoneException(RBAC_MESSAGES.invitationExpired);
    }
    return row;
  }

  /** One account per email, and one pending invitation per email in an organisation. */
  private async assertInvitable(organizationId: string, email: string, exceptId?: string) {
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { membership: { select: { organizationId: true } } },
    });
    if (user) {
      throw new ConflictException(
        user.membership?.organizationId === organizationId
          ? RBAC_MESSAGES.alreadyEmployee
          : RBAC_MESSAGES.emailInOtherOrganization,
      );
    }
    const pending = await this.prisma.invitation.count({
      where: {
        organizationId,
        email: { equals: email, mode: 'insensitive' },
        status: 'pending',
        expiresAt: { gt: new Date() },
        id: exceptId ? { not: exceptId } : undefined,
      },
    });
    if (pending > 0) throw new ConflictException(RBAC_MESSAGES.invitationPending);
  }

  private async sweepExpired(organizationId: string): Promise<void> {
    await this.prisma.invitation.updateMany({
      where: { organizationId, status: 'pending', expiresAt: { lte: new Date() } },
      data: { status: 'expired' },
    });
  }

  private async rolePermissions(roleId: string): Promise<string[]> {
    const rows = await this.prisma.rolePermission.findMany({
      where: { roleId },
      select: { permission: true },
    });
    return rows.map((row) => row.permission);
  }

  private async find(organizationId: string, invitationId: string): Promise<InvitationRow> {
    const row = await this.prisma.invitation.findFirst({
      where: { id: invitationId, organizationId },
      include: invitationInclude,
    });
    if (!row) throw new NotFoundException(RBAC_MESSAGES.invitationNotFound);
    return row;
  }
}

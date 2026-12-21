import { GUARDS_METADATA, METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { ModulesContainer } from '@nestjs/core';
import { SMTPServer } from 'smtp-server';
import type { AddressInfo } from 'net';
import {
  API_ROUTES,
  PROJECT_API_ROUTES,
  RBAC_API_ROUTES,
  RBAC_MESSAGES,
  REQUIREMENT_API_ROUTES,
  TEST_RUN_API_ROUTES,
} from '@quality-intelligence/shared/tokens';
import { JwtAuthGuard } from '../../src/auth/jwt-auth.guard';
import { ANY_MEMBER_KEY, PERMISSION_KEY, PermissionsGuard } from '../../src/auth/permissions.guard';
import { McpTokenGuard } from '../../src/mcp/mcp-token.guard';
import { OrganizationService } from '../../src/organization/organization.service';
import {
  addProjectMembers,
  bearer,
  closeTestContext,
  contextHeaders,
  createTestContext,
  type TestContext,
} from '../helpers/app';
import { TEST_PASSWORD } from '../helpers/test-users';

interface Captured {
  to: string;
  raw: string;
}

/** A real SMTP server on a random local port, so delivery is tested end to end. */
async function startSmtp(): Promise<{ server: SMTPServer; port: number; inbox: Captured[] }> {
  const inbox: Captured[] = [];
  const server = new SMTPServer({
    authOptional: false,
    allowInsecureAuth: true,
    disabledCommands: ['STARTTLS'],
    logger: false,
    onAuth(auth, _session, callback) {
      if (auth.username === 'qi-mailer' && auth.password === 'app-password-123') {
        callback(null, { user: auth.username });
      } else {
        callback(new Error('Invalid username or password'));
      }
    },
    onData(stream, session, callback) {
      let raw = '';
      stream.on('data', (chunk: Buffer) => (raw += chunk.toString('utf8')));
      stream.on('end', () => {
        inbox.push({ to: session.envelope.rcptTo.map((rcpt) => rcpt.address).join(','), raw });
        callback();
      });
    },
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.server.address() as AddressInfo;
  return { server, port, inbox };
}

/** Quoted-printable soft breaks and =3D are undone so the link can be read from the raw mail. */
const decodeQp = (raw: string) => raw.replace(/=\r?\n/g, '').replace(/=3D/g, '=');
const tokenFrom = (raw: string) =>
  /accept-invitation\?token=([A-Za-z0-9_-]+)/.exec(decodeQp(raw))?.[1];

describe('organisations, roles, employees and invitations', () => {
  let ctx: TestContext;
  let smtp: Awaited<ReturnType<typeof startSmtp>>;
  let projectId: string;
  let environmentId: string;
  let roles: { id: string; key: string; scope: string; name: string }[];
  const roleId = (key: string) => roles.find((role) => role.key === key)!.id;
  const userId = async (email: string) =>
    (await ctx.prisma.user.findUniqueOrThrow({ where: { email } })).id;
  const login = async (email: string, password = TEST_PASSWORD) =>
    (await ctx.http().post(API_ROUTES.auth.login).send({ email, password }).expect(200)).body
      .accessToken as string;

  beforeAll(async () => {
    ctx = await createTestContext();
    smtp = await startSmtp();
    const project = await ctx
      .http()
      .post(PROJECT_API_ROUTES.list)
      .set(bearer(ctx.tokens.admin))
      .send({
        name: 'RBAC project',
        key: 'RB',
        environments: [{ name: 'qa', baseUrl: 'https://qa.example.com' }],
      })
      .expect(201);
    projectId = project.body.id;
    environmentId = project.body.environments[0].id;
    await addProjectMembers(ctx, projectId);
    roles = (await ctx.http().get(RBAC_API_ROUTES.roles).set(bearer(ctx.tokens.admin)).expect(200))
      .body;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => smtp.server.close(() => resolve()));
    await closeTestContext(ctx);
  });

  describe('backend authorisation coverage', () => {
    it('names a permission (or a deliberate any-member marker) on every signed-in route', () => {
      const missing: string[] = [];
      const authGuards = [JwtAuthGuard, McpTokenGuard];
      for (const module of ctx.app.get(ModulesContainer).values()) {
        for (const wrapper of module.controllers.values()) {
          const controller = wrapper.metatype as (new (...args: never[]) => object) | null;
          if (!controller) continue;
          const classGuards: unknown[] = Reflect.getMetadata(GUARDS_METADATA, controller) ?? [];
          for (const name of Object.getOwnPropertyNames(controller.prototype)) {
            const handler = controller.prototype[name as keyof object] as unknown;
            if (
              typeof handler !== 'function' ||
              Reflect.getMetadata(PATH_METADATA, handler) === undefined
            )
              continue;
            if (Reflect.getMetadata(METHOD_METADATA, handler) === undefined) continue;
            const guards = [
              ...classGuards,
              ...(Reflect.getMetadata(GUARDS_METADATA, handler) ?? []),
            ];
            if (!guards.some((guard) => authGuards.includes(guard as typeof JwtAuthGuard)))
              continue;
            const permissions = Reflect.getMetadata(PERMISSION_KEY, handler);
            const anyMember = Reflect.getMetadata(ANY_MEMBER_KEY, handler);
            if (!permissions?.length && !anyMember) missing.push(`${controller.name}.${name}`);
            // The permission check needs the signed-in user, so authentication must run first.
            const authAt = guards.findIndex((guard) =>
              authGuards.includes(guard as typeof JwtAuthGuard),
            );
            const permissionAt = guards.indexOf(PermissionsGuard);
            if (permissionAt !== -1 && permissionAt < authAt) {
              missing.push(`${controller.name}.${name} (permission check before sign-in)`);
            }
          }
        }
      }
      expect(missing).toEqual([]);
    });
  });

  describe('roles and the permission matrix', () => {
    it('ships the default organisation and project roles, and the catalogue by module', async () => {
      expect(roles.map((role) => role.key)).toEqual(
        expect.arrayContaining([
          'org-owner',
          'org-admin',
          'org-member',
          'project-admin',
          'project-manager',
          'qa-lead',
          'qa-engineer',
          'developer',
          'viewer',
        ]),
      );
      const catalogue = await ctx
        .http()
        .get(RBAC_API_ROUTES.permissions)
        .set(bearer(ctx.tokens.admin))
        .expect(200);
      const keys = catalogue.body.map((entry: { key: string }) => entry.key);
      expect(keys).toEqual(
        expect.arrayContaining(['defects:submit-to-github', 'email-settings:manage']),
      );
      await ctx.http().get(RBAC_API_ROUTES.roles).set(bearer(ctx.tokens.tester)).expect(403);
    });

    it('protects system roles: no edits or deletes, but they can be duplicated', async () => {
      await ctx
        .http()
        .patch(RBAC_API_ROUTES.role(roleId('qa-engineer')))
        .set(bearer(ctx.tokens.admin))
        .send({ permissions: [] })
        .expect(403);
      await ctx
        .http()
        .delete(RBAC_API_ROUTES.role(roleId('viewer')))
        .set(bearer(ctx.tokens.admin))
        .expect(403);
      const copy = await ctx
        .http()
        .post(RBAC_API_ROUTES.roleDuplicate(roleId('qa-engineer')))
        .set(bearer(ctx.tokens.admin))
        .send({ name: 'Automation engineer' })
        .expect(201);
      expect(copy.body).toMatchObject({ isSystem: false, scope: 'project' });
      expect(copy.body.permissions).toContain('test-runs:execute');
    });

    it('creates, edits, records history and deletes an unused custom role', async () => {
      const created = await ctx
        .http()
        .post(RBAC_API_ROUTES.roles)
        .set(bearer(ctx.tokens.admin))
        .send({
          name: 'Auditor',
          scope: 'organization',
          permissions: ['audit-logs:view', 'employees:view'],
        })
        .expect(201);
      await ctx
        .http()
        .post(RBAC_API_ROUTES.roles)
        .set(bearer(ctx.tokens.admin))
        .send({ name: 'Auditor', scope: 'organization', permissions: [] })
        .expect(409);
      await ctx
        .http()
        .post(RBAC_API_ROUTES.roles)
        .set(bearer(ctx.tokens.admin))
        .send({ name: 'Mixed', scope: 'organization', permissions: ['test-runs:execute'] })
        .expect(400);
      await ctx
        .http()
        .post(RBAC_API_ROUTES.roles)
        .set(bearer(ctx.tokens.admin))
        .send({ name: 'Bogus', scope: 'project', permissions: ['everything:all'] })
        .expect(400);
      const edited = await ctx
        .http()
        .patch(RBAC_API_ROUTES.role(created.body.id))
        .set(bearer(ctx.tokens.admin))
        .send({ permissions: ['audit-logs:view'], description: 'Reads the audit log' })
        .expect(200);
      expect(edited.body.permissions).toEqual(['audit-logs:view']);
      // Audit entries are written asynchronously.
      await new Promise((resolve) => setTimeout(resolve, 200));
      const history = await ctx
        .http()
        .get(RBAC_API_ROUTES.roleHistory(created.body.id))
        .set(bearer(ctx.tokens.admin))
        .expect(200);
      const update = history.body.find(
        (entry: { action: string }) => entry.action === 'Roles.updated',
      );
      expect(update.details.removed).toEqual(['employees:view']);
      await ctx
        .http()
        .delete(RBAC_API_ROUTES.role(created.body.id))
        .set(bearer(ctx.tokens.admin))
        .expect(204);
    });

    it('refuses to delete a role that is still assigned', async () => {
      const response = await ctx
        .http()
        .delete(RBAC_API_ROUTES.role(roleId('lead')))
        .set(bearer(ctx.tokens.admin))
        .expect(409);
      expect(response.body.message).toBe(RBAC_MESSAGES.roleInUse);
    });
  });

  describe('privilege escalation and administrator safeguards', () => {
    let adminToken: string;
    let adminUserId: string;
    let ownerId: string;

    beforeAll(async () => {
      ownerId = await userId('admin@qi.test');
      const created = await ctx
        .http()
        .post(RBAC_API_ROUTES.employees)
        .set(bearer(ctx.tokens.admin))
        .send({
          email: 'org.admin@qi.test',
          firstName: 'Org',
          lastName: 'Admin',
          password: TEST_PASSWORD,
          orgRoleId: roleId('org-admin'),
        })
        .expect(201);
      adminUserId = created.body.id;
      adminToken = await login('org.admin@qi.test');
    });

    it('lets an administrator grant only permissions they hold', async () => {
      const refused = await ctx
        .http()
        .post(RBAC_API_ROUTES.roles)
        .set(bearer(adminToken))
        .send({
          name: 'Shadow owner',
          scope: 'organization',
          permissions: ['organisation:manage-ownership'],
        })
        .expect(403);
      expect(refused.body.message).toBe(RBAC_MESSAGES.escalation);
      await ctx
        .http()
        .patch(RBAC_API_ROUTES.employee(await userId('tester@qi.test')))
        .set(bearer(adminToken))
        .send({ orgRoleId: roleId('org-owner') })
        .expect(403);
    });

    it('stops an administrator from touching an owner, and anyone from changing themselves', async () => {
      await ctx
        .http()
        .post(RBAC_API_ROUTES.employeeSuspend(ownerId))
        .set(bearer(adminToken))
        .expect(403);
      await ctx
        .http()
        .patch(RBAC_API_ROUTES.employee(ownerId))
        .set(bearer(adminToken))
        .send({ orgRoleId: roleId('org-member') })
        .expect(403);
      await ctx
        .http()
        .post(RBAC_API_ROUTES.employeeSuspend(adminUserId))
        .set(bearer(adminToken))
        .expect(403);
      await ctx
        .http()
        .delete(RBAC_API_ROUTES.employee(ownerId))
        .set(bearer(ctx.tokens.admin))
        .expect(403);
    });

    it('keeps at least one owner', async () => {
      // A custom role holding every organisation permission can act on owners, but not remove the last one.
      const all = (
        await ctx
          .http()
          .get(RBAC_API_ROUTES.role(roleId('org-owner')))
          .set(bearer(ctx.tokens.admin))
      ).body.permissions;
      const superRole = await ctx
        .http()
        .post(RBAC_API_ROUTES.roles)
        .set(bearer(ctx.tokens.admin))
        .send({ name: 'Super admin', scope: 'organization', permissions: all })
        .expect(201);
      await ctx
        .http()
        .patch(RBAC_API_ROUTES.employee(adminUserId))
        .set(bearer(ctx.tokens.admin))
        .send({ orgRoleId: superRole.body.id })
        .expect(200);
      const superToken = await login('org.admin@qi.test');
      const response = await ctx
        .http()
        .patch(RBAC_API_ROUTES.employee(ownerId))
        .set(bearer(superToken))
        .send({ orgRoleId: roleId('org-member') })
        .expect(400);
      expect(response.body.message).toBe(RBAC_MESSAGES.lastOwner);
      await ctx
        .http()
        .patch(RBAC_API_ROUTES.employee(adminUserId))
        .set(bearer(ctx.tokens.admin))
        .send({ orgRoleId: roleId('org-admin') })
        .expect(200);
    });

    it('suspends at once: the existing session and sign-in stop working until reactivated', async () => {
      const memberToken = await login('tester@qi.test');
      const testerId = await userId('tester@qi.test');
      await ctx
        .http()
        .post(RBAC_API_ROUTES.employeeSuspend(testerId))
        .set(bearer(adminToken))
        .expect(200);
      await ctx.http().get(API_ROUTES.auth.me).set(bearer(memberToken)).expect(401);
      const refused = await ctx
        .http()
        .post(API_ROUTES.auth.login)
        .send({ email: 'tester@qi.test', password: TEST_PASSWORD })
        .expect(401);
      expect(refused.body.message).toMatch(/suspended/);
      await ctx
        .http()
        .post(RBAC_API_ROUTES.employeeActivate(testerId))
        .set(bearer(adminToken))
        .expect(200);
      ctx.tokens.tester = await login('tester@qi.test');
    });
  });

  describe('project roles', () => {
    const inProject = (token: string) => contextHeaders(token, projectId, environmentId);

    it('applies a project role change on the very next request', async () => {
      const testerId = await userId('tester@qi.test');
      await ctx
        .http()
        .post(REQUIREMENT_API_ROUTES.list)
        .set(inProject(ctx.tokens.tester))
        .send({
          title: 'Allowed as QA engineer',
          priority: 'medium',
          tags: [],
          description: '',
          acceptanceCriteria: '',
        })
        .expect(201);
      await ctx
        .http()
        .patch(RBAC_API_ROUTES.projectMemberRole(projectId, testerId))
        .set(bearer(ctx.tokens.admin))
        .send({ roleId: roleId('viewer') })
        .expect(200);
      await ctx
        .http()
        .post(REQUIREMENT_API_ROUTES.list)
        .set(inProject(ctx.tokens.tester))
        .send({
          title: 'Refused as viewer',
          priority: 'medium',
          tags: [],
          description: '',
          acceptanceCriteria: '',
        })
        .expect(403);
      await ctx
        .http()
        .get(REQUIREMENT_API_ROUTES.list)
        .set(inProject(ctx.tokens.tester))
        .expect(200);
      await ctx
        .http()
        .post(TEST_RUN_API_ROUTES.list)
        .set(inProject(ctx.tokens.tester))
        .send({})
        .expect(403);
      const access = await ctx
        .http()
        .get(PROJECT_API_ROUTES.access(projectId))
        .set(bearer(ctx.tokens.tester))
        .expect(200);
      expect(access.body).toMatchObject({ role: { key: 'viewer' }, viaOrganization: false });
      expect(access.body.permissions).not.toContain('requirements:create');
      await ctx
        .http()
        .patch(RBAC_API_ROUTES.projectMemberRole(projectId, testerId))
        .set(bearer(ctx.tokens.admin))
        .send({ roleId: roleId('qa-engineer') })
        .expect(200);
    });

    it('lets a QA lead give only roles within their own project permissions', async () => {
      const testerId = await userId('tester@qi.test');
      await ctx
        .http()
        .patch(RBAC_API_ROUTES.projectMemberRole(projectId, testerId))
        .set(bearer(ctx.tokens.qa_lead))
        .send({ roleId: roleId('project-admin') })
        .expect(403);
      await ctx
        .http()
        .patch(RBAC_API_ROUTES.projectMemberRole(projectId, testerId))
        .set(bearer(ctx.tokens.qa_lead))
        .send({ roleId: roleId('developer') })
        .expect(200);
      await ctx
        .http()
        .patch(RBAC_API_ROUTES.projectMemberRole(projectId, testerId))
        .set(bearer(ctx.tokens.qa_lead))
        .send({ roleId: roleId('org-member') })
        .expect(400);
    });

    it('explains effective access and answers permission checks', async () => {
      const testerId = await userId('tester@qi.test');
      const access = await ctx
        .http()
        .get(RBAC_API_ROUTES.employeeAccess(testerId))
        .set(bearer(ctx.tokens.admin))
        .expect(200);
      const project = access.body.projects.find(
        (item: { projectId: string }) => item.projectId === projectId,
      );
      expect(project.role.key).toBe('developer');
      const check = await ctx
        .http()
        .get(RBAC_API_ROUTES.accessCheck)
        .query({ userId: testerId, permission: 'test-cases:approve', projectId })
        .set(bearer(ctx.tokens.admin))
        .expect(200);
      expect(check.body).toEqual({ allowed: false, reason: expect.stringContaining('Developer') });
      const owner = await ctx
        .http()
        .get(RBAC_API_ROUTES.accessCheck)
        .query({ userId: await userId('admin@qi.test'), permission: 'projects:delete', projectId })
        .set(bearer(ctx.tokens.admin))
        .expect(200);
      expect(owner.body.allowed).toBe(true);
    });
  });

  describe('email settings', () => {
    it('saves SMTP settings with the password encrypted and never returned or logged', async () => {
      await ctx
        .http()
        .put(RBAC_API_ROUTES.emailSettings)
        .set(bearer(ctx.tokens.admin))
        .send({
          host: 'smtp.example.com',
          port: 25,
          security: 'none',
          username: 'qi-mailer',
          password: 'app-password-123',
          fromEmail: 'qa@example.com',
          fromName: 'QA Team',
        })
        .expect(400);
      const saved = await ctx
        .http()
        .put(RBAC_API_ROUTES.emailSettings)
        .set(bearer(ctx.tokens.admin))
        .send({
          host: '127.0.0.1',
          port: smtp.port,
          security: 'none',
          username: 'qi-mailer',
          password: 'app-password-123',
          fromEmail: 'qa@example.com',
          fromName: 'QA Team',
        })
        .expect(200);
      expect(saved.body).toMatchObject({
        configured: true,
        hasPassword: true,
        username: 'qi-mailer',
      });
      expect(JSON.stringify(saved.body)).not.toContain('app-password-123');
      const row = await ctx.prisma.emailSettings.findFirstOrThrow();
      expect(row.passwordEncrypted).toMatch(/^v1:/);
      await new Promise((resolve) => setTimeout(resolve, 200));
      const audit = await ctx.prisma.auditLog.findMany({
        where: { action: 'EmailSettings.saved' },
      });
      expect(JSON.stringify(audit)).not.toContain('app-password-123');
      await ctx
        .http()
        .get(RBAC_API_ROUTES.emailSettings)
        .set(bearer(ctx.tokens.qa_lead))
        .expect(403);
    });

    it('sends a test email through the SMTP server', async () => {
      const result = await ctx
        .http()
        .post(RBAC_API_ROUTES.emailTest)
        .set(bearer(ctx.tokens.admin))
        .send({ to: 'someone@example.com' })
        .expect(200);
      expect(result.body).toEqual({ delivered: true, error: null });
      expect(smtp.inbox.at(-1)?.to).toBe('someone@example.com');
      const settings = await ctx
        .http()
        .get(RBAC_API_ROUTES.emailSettings)
        .set(bearer(ctx.tokens.admin));
      expect(settings.body.lastTestStatus).toBe('sent');
    });
  });

  describe('invitations', () => {
    let invitationId: string;
    let token: string;

    it('invites by email: the link uses the configured app address and grants nothing yet', async () => {
      const sent = await ctx
        .http()
        .post(RBAC_API_ROUTES.invitations)
        .set(bearer(ctx.tokens.admin))
        .send({
          email: 'New.Hire@Example.com',
          firstName: 'Nia',
          orgRoleId: roleId('org-member'),
          department: 'QA',
          projects: [{ projectId, roleId: roleId('qa-engineer') }],
        })
        .expect(201);
      expect(sent.body).toMatchObject({ delivered: true, deliveryError: null });
      expect(sent.body.invitation).toMatchObject({
        email: 'new.hire@example.com',
        status: 'pending',
        sendCount: 1,
      });
      invitationId = sent.body.invitation.id;
      const mail = smtp.inbox.at(-1)!;
      expect(mail.to).toBe('new.hire@example.com');
      const decoded = decodeQp(mail.raw);
      expect(decoded).toContain('https://qi.example.test/accept-invitation?token=');
      expect(decoded).toContain('RBAC project');
      expect(decoded).not.toContain('localhost');
      token = tokenFrom(mail.raw)!;
      expect(token).toBeDefined();
      const row = await ctx.prisma.invitation.findUniqueOrThrow({ where: { id: invitationId } });
      expect(row.tokenHash).not.toContain(token);
      expect(await ctx.prisma.user.count({ where: { email: 'new.hire@example.com' } })).toBe(0);
    });

    it('prevents a second pending invitation and invitations to existing accounts', async () => {
      await ctx
        .http()
        .post(RBAC_API_ROUTES.invitations)
        .set(bearer(ctx.tokens.admin))
        .send({ email: 'new.hire@example.com', orgRoleId: roleId('org-member') })
        .expect(409);
      const existing = await ctx
        .http()
        .post(RBAC_API_ROUTES.invitations)
        .set(bearer(ctx.tokens.admin))
        .send({ email: 'tester@qi.test', orgRoleId: roleId('org-member') })
        .expect(409);
      expect(existing.body.message).toBe(RBAC_MESSAGES.alreadyEmployee);
      await ctx
        .http()
        .post(RBAC_API_ROUTES.invitations)
        .set(bearer(ctx.tokens.tester))
        .send({ email: 'x@example.com', orgRoleId: roleId('org-member') })
        .expect(403);
    });

    it('resends with a new link, so the old link stops working', async () => {
      const resent = await ctx
        .http()
        .post(RBAC_API_ROUTES.invitationResend(invitationId))
        .set(bearer(ctx.tokens.admin))
        .expect(200);
      expect(resent.body.invitation.sendCount).toBe(2);
      const fresh = tokenFrom(smtp.inbox.at(-1)!.raw)!;
      expect(fresh).not.toBe(token);
      await ctx.http().post(RBAC_API_ROUTES.invitationPreview).send({ token }).expect(404);
      token = fresh;
    });

    it('shows the invitation and accepts it once, creating the account and memberships', async () => {
      const preview = await ctx
        .http()
        .post(RBAC_API_ROUTES.invitationPreview)
        .send({ token })
        .expect(200);
      expect(preview.body).toMatchObject({
        email: 'new.hire@example.com',
        roleName: 'Organisation Member',
        projects: [{ name: 'RBAC project', roleName: 'QA Engineer' }],
      });
      await ctx
        .http()
        .post(RBAC_API_ROUTES.invitationAccept)
        .send({ token, firstName: 'Nia', lastName: 'Hire', password: 'Welcome-Password-1' })
        .expect(201);
      await ctx
        .http()
        .post(RBAC_API_ROUTES.invitationAccept)
        .send({ token, firstName: 'Nia', lastName: 'Hire', password: 'Welcome-Password-1' })
        .expect(409);
      const hire = await login('new.hire@example.com', 'Welcome-Password-1');
      const me = await ctx.http().get(API_ROUTES.auth.me).set(bearer(hire)).expect(200);
      expect(me.body.orgRole.key).toBe('org-member');
      const access = await ctx
        .http()
        .get(PROJECT_API_ROUTES.access(projectId))
        .set(bearer(hire))
        .expect(200);
      expect(access.body.role.key).toBe('qa-engineer');
      const employee = await ctx
        .http()
        .get(RBAC_API_ROUTES.employee(await userId('new.hire@example.com')))
        .set(bearer(ctx.tokens.admin))
        .expect(200);
      expect(employee.body).toMatchObject({ department: 'QA', invitationStatus: 'accepted' });
    });

    it('rejects revoked and expired links', async () => {
      const revokedInvite = await ctx
        .http()
        .post(RBAC_API_ROUTES.invitations)
        .set(bearer(ctx.tokens.admin))
        .send({ email: 'revoked@example.com', orgRoleId: roleId('org-member') })
        .expect(201);
      const revokedToken = tokenFrom(smtp.inbox.at(-1)!.raw)!;
      await ctx
        .http()
        .post(RBAC_API_ROUTES.invitationRevoke(revokedInvite.body.invitation.id))
        .set(bearer(ctx.tokens.admin))
        .expect(200);
      await ctx
        .http()
        .post(RBAC_API_ROUTES.invitationPreview)
        .send({ token: revokedToken })
        .expect(410);
      await ctx
        .http()
        .post(RBAC_API_ROUTES.invitationAccept)
        .send({
          token: revokedToken,
          firstName: 'R',
          lastName: 'V',
          password: 'Welcome-Password-1',
        })
        .expect(410);

      const expiring = await ctx
        .http()
        .post(RBAC_API_ROUTES.invitations)
        .set(bearer(ctx.tokens.admin))
        .send({ email: 'late@example.com', orgRoleId: roleId('org-member') })
        .expect(201);
      const lateToken = tokenFrom(smtp.inbox.at(-1)!.raw)!;
      await ctx.prisma.invitation.update({
        where: { id: expiring.body.invitation.id },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
      await ctx
        .http()
        .post(RBAC_API_ROUTES.invitationAccept)
        .send({ token: lateToken, firstName: 'L', lastName: 'T', password: 'Welcome-Password-1' })
        .expect(410);
      const list = await ctx
        .http()
        .get(RBAC_API_ROUTES.invitations)
        .set(bearer(ctx.tokens.admin))
        .expect(200);
      const statuses = Object.fromEntries(
        list.body.map((item: { email: string; status: string }) => [item.email, item.status]),
      );
      expect(statuses).toMatchObject({
        'late@example.com': 'expired',
        'revoked@example.com': 'revoked',
        'new.hire@example.com': 'accepted',
      });
      expect(
        await ctx.prisma.user.count({
          where: { email: { in: ['late@example.com', 'revoked@example.com'] } },
        }),
      ).toBe(0);
    });

    it('keeps the invitation when the email cannot be delivered, and says why', async () => {
      await ctx
        .http()
        .put(RBAC_API_ROUTES.emailSettings)
        .set(bearer(ctx.tokens.admin))
        .send({
          host: '127.0.0.1',
          port: smtp.port,
          security: 'none',
          username: 'qi-mailer',
          password: 'wrong-password',
          fromEmail: 'qa@example.com',
          fromName: 'QA Team',
        })
        .expect(200);
      const sent = await ctx
        .http()
        .post(RBAC_API_ROUTES.invitations)
        .set(bearer(ctx.tokens.admin))
        .send({ email: 'unlucky@example.com', orgRoleId: roleId('org-member') })
        .expect(201);
      expect(sent.body.delivered).toBe(false);
      expect(sent.body.deliveryError).toEqual(expect.any(String));
      expect(sent.body.deliveryError).not.toContain('wrong-password');
      expect(sent.body.invitation.lastDelivery.status).toBe('failed');
      const deliveries = await ctx
        .http()
        .get(RBAC_API_ROUTES.emailDeliveries)
        .set(bearer(ctx.tokens.admin))
        .expect(200);
      expect(deliveries.body[0]).toMatchObject({ to: 'unlucky@example.com', status: 'failed' });
    });
  });

  describe('organisation isolation', () => {
    let otherToken: string;

    beforeAll(async () => {
      const user = await ctx.prisma.user.create({
        data: {
          email: 'owner@other.test',
          firstName: 'Other',
          lastName: 'Owner',
          passwordHash: (
            await ctx.prisma.user.findUniqueOrThrow({ where: { email: 'admin@qi.test' } })
          ).passwordHash,
        },
      });
      await ctx.app.get(OrganizationService).create(ctx.prisma as never, 'Other Corp', user.id);
      otherToken = await login('owner@other.test');
    });

    it('shows another organisation none of this one’s projects, people, roles or logs', async () => {
      const projects = await ctx
        .http()
        .get(PROJECT_API_ROUTES.list)
        .set(bearer(otherToken))
        .expect(200);
      expect(projects.body).toEqual([]);
      await ctx
        .http()
        .get(PROJECT_API_ROUTES.detail(projectId))
        .set(bearer(otherToken))
        .expect(404);
      await ctx
        .http()
        .get(REQUIREMENT_API_ROUTES.list)
        .set(contextHeaders(otherToken, projectId, environmentId))
        .expect(403);
      const people = await ctx
        .http()
        .get(RBAC_API_ROUTES.employees)
        .set(bearer(otherToken))
        .expect(200);
      expect(people.body.items.map((item: { email: string }) => item.email)).toEqual([
        'owner@other.test',
      ]);
      await ctx
        .http()
        .get(RBAC_API_ROUTES.employee(await userId('tester@qi.test')))
        .set(bearer(otherToken))
        .expect(404);
      const theirRoles = await ctx
        .http()
        .get(RBAC_API_ROUTES.roles)
        .set(bearer(otherToken))
        .expect(200);
      expect(theirRoles.body.map((role: { id: string }) => role.id)).not.toContain(
        roleId('qa-engineer'),
      );
      const logs = await ctx.http().get('/api/v1/audit-logs').set(bearer(otherToken)).expect(200);
      // Only the other organisation's own activity, never this organisation's people.
      const otherOwnerId = await userId('owner@other.test');
      expect(logs.body.items.length).toBeGreaterThan(0);
      expect(
        logs.body.items.every((item: { userId: string | null }) => item.userId === otherOwnerId),
      ).toBe(true);
      const invitations = await ctx
        .http()
        .get(RBAC_API_ROUTES.invitations)
        .set(bearer(otherToken))
        .expect(200);
      expect(invitations.body).toEqual([]);
      await ctx
        .http()
        .get(RBAC_API_ROUTES.emailSettings)
        .set(bearer(otherToken))
        .expect(200)
        .expect((res) => {
          expect(res.body.configured).toBe(false);
        });
    });

    it('refuses another organisation’s roles and projects in assignments', async () => {
      const theirRoles = (await ctx.http().get(RBAC_API_ROUTES.roles).set(bearer(otherToken))).body;
      const theirMember = theirRoles.find((role: { key: string }) => role.key === 'org-member').id;
      await ctx
        .http()
        .post(RBAC_API_ROUTES.invitations)
        .set(bearer(otherToken))
        .send({ email: 'x@other.test', orgRoleId: roleId('org-member') })
        .expect(400);
      await ctx
        .http()
        .post(RBAC_API_ROUTES.invitations)
        .set(bearer(otherToken))
        .send({
          email: 'x@other.test',
          orgRoleId: theirMember,
          projects: [{ projectId, roleId: roleId('qa-engineer') }],
        })
        .expect(400);
    });
  });
});

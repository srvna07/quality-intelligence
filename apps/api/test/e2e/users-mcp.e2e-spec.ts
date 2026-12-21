import {
  ACCOUNT_API_ROUTES,
  API_BASE_PATH,
  API_ROUTES,
  PROJECT_API_ROUTES,
  RBAC_API_ROUTES,
} from '@quality-intelligence/shared/tokens';
import {
  addProjectMembers,
  bearer,
  closeTestContext,
  createTestContext,
  type TestContext,
} from '../helpers/app';

const MCP_URL = `${API_BASE_PATH}/mcp`;
const MCP_HEADERS = { Accept: 'application/json, text/event-stream' };

describe('users, account tokens and the MCP server', () => {
  let ctx: TestContext;
  let adminId: string;
  let newUserId: string;
  let projectId: string;

  const mcp = (token: string, method: string, params: Record<string, unknown> = {}, id = 1) =>
    ctx
      .http()
      .post(MCP_URL)
      .set({ ...MCP_HEADERS, Authorization: `Bearer ${token}` })
      .send({ jsonrpc: '2.0', id, method, params });

  beforeAll(async () => {
    ctx = await createTestContext();
    adminId = (await ctx.prisma.user.findUniqueOrThrow({ where: { email: 'admin@qi.test' } })).id;
    const project = await ctx
      .http()
      .post(PROJECT_API_ROUTES.list)
      .set(bearer(ctx.tokens.admin))
      .send({
        name: 'MCP project',
        environments: [{ name: 'dev', baseUrl: 'https://dev.example.com' }],
      })
      .expect(201);
    await addProjectMembers(ctx, project.body.id);
    projectId = project.body.id;
    await ctx.prisma.requirement.create({
      data: { projectId, title: 'Export invoices', acceptanceCriteria: '- CSV downloads' },
    });
  });

  afterAll(async () => {
    await closeTestContext(ctx);
  });

  describe('employee administration', () => {
    let memberRoleId: string;
    let leadRoleId: string;

    beforeAll(async () => {
      const roles = await ctx
        .http()
        .get(RBAC_API_ROUTES.roles)
        .set(bearer(ctx.tokens.admin))
        .expect(200);
      memberRoleId = roles.body.find((role: { key: string }) => role.key === 'org-member').id;
      leadRoleId = roles.body.find((role: { key: string }) => role.key === 'lead').id;
    });

    it('is for holders of employee permissions only, and records refused attempts', async () => {
      await ctx
        .http()
        .post(RBAC_API_ROUTES.employees)
        .set(bearer(ctx.tokens.qa_lead))
        .send({})
        .expect(403);
      await ctx.http().get(RBAC_API_ROUTES.employees).set(bearer(ctx.tokens.tester)).expect(403);
      const denied = await ctx.prisma.auditLog.findFirst({
        where: { action: 'EmployeesController.list.denied', statusCode: 403 },
      });
      expect(denied).not.toBeNull();
      const list = await ctx
        .http()
        .get(RBAC_API_ROUTES.employees)
        .set(bearer(ctx.tokens.admin))
        .expect(200);
      expect(list.body.items.map((user: { email: string }) => user.email)).toEqual(
        expect.arrayContaining(['admin@qi.test', 'lead@qi.test', 'tester@qi.test']),
      );
      expect(JSON.stringify(list.body)).not.toContain('passwordHash');
    });

    it('creates employees, rejects duplicates and lets the new employee sign in', async () => {
      const created = await ctx
        .http()
        .post(RBAC_API_ROUTES.employees)
        .set(bearer(ctx.tokens.admin))
        .send({
          email: 'New.User@QI.test',
          firstName: 'New',
          lastName: 'User',
          orgRoleId: memberRoleId,
          password: 'First-Password-1',
          department: 'QA',
        })
        .expect(201);
      newUserId = created.body.id;
      expect(created.body).toMatchObject({
        email: 'new.user@qi.test',
        orgRole: { key: 'org-member' },
        status: 'active',
        department: 'QA',
      });
      await ctx
        .http()
        .post(RBAC_API_ROUTES.employees)
        .set(bearer(ctx.tokens.admin))
        .send({
          email: 'new.user@qi.test',
          firstName: 'A',
          lastName: 'B',
          orgRoleId: memberRoleId,
          password: 'First-Password-1',
        })
        .expect(409);
      await ctx
        .http()
        .post(API_ROUTES.auth.login)
        .send({ email: 'new.user@qi.test', password: 'First-Password-1' })
        .expect(200);
    });

    it('protects the owner themselves and the last owner', async () => {
      await ctx
        .http()
        .patch(RBAC_API_ROUTES.employee(adminId))
        .set(bearer(ctx.tokens.admin))
        .send({ orgRoleId: memberRoleId })
        .expect(403);
      await ctx
        .http()
        .post(RBAC_API_ROUTES.employeeDeactivate(adminId))
        .set(bearer(ctx.tokens.admin))
        .expect(403);
      const promoted = await ctx
        .http()
        .patch(RBAC_API_ROUTES.employee(newUserId))
        .set(bearer(ctx.tokens.admin))
        .send({ orgRoleId: leadRoleId })
        .expect(200);
      expect(promoted.body.orgRole.key).toBe('lead');
    });

    it('deactivates an employee: their sign-in, sessions and tokens stop working', async () => {
      const login = await ctx
        .http()
        .post(API_ROUTES.auth.login)
        .send({ email: 'new.user@qi.test', password: 'First-Password-1' })
        .expect(200);
      const token = await ctx
        .http()
        .post(ACCOUNT_API_ROUTES.tokens)
        .set(bearer(login.body.accessToken))
        .send({ name: 'CI bot' })
        .expect(201);
      await ctx
        .http()
        .post(RBAC_API_ROUTES.employeeDeactivate(newUserId))
        .set(bearer(ctx.tokens.admin))
        .expect(200);
      await ctx.http().get(API_ROUTES.auth.me).set(bearer(login.body.accessToken)).expect(401);
      await ctx
        .http()
        .post(API_ROUTES.auth.login)
        .send({ email: 'new.user@qi.test', password: 'First-Password-1' })
        .expect(401);
      await mcp(token.body.token, 'tools/list').expect(401);

      await ctx
        .http()
        .post(RBAC_API_ROUTES.employeeActivate(newUserId))
        .set(bearer(ctx.tokens.admin))
        .expect(200);
      await ctx
        .http()
        .post(RBAC_API_ROUTES.employeeResetPassword(newUserId))
        .set(bearer(ctx.tokens.admin))
        .send({ password: 'Second-Password-2' })
        .expect(200);
      await ctx
        .http()
        .post(API_ROUTES.auth.login)
        .send({ email: 'new.user@qi.test', password: 'Second-Password-2' })
        .expect(200);
    });

    it('lets a user change their own password after confirming the current one', async () => {
      const login = await ctx
        .http()
        .post(API_ROUTES.auth.login)
        .send({ email: 'new.user@qi.test', password: 'Second-Password-2' })
        .expect(200);
      await ctx
        .http()
        .post(ACCOUNT_API_ROUTES.password)
        .set(bearer(login.body.accessToken))
        .send({ currentPassword: 'nope-nope-1', newPassword: 'Third-Password-3' })
        .expect(401);
      await ctx
        .http()
        .post(ACCOUNT_API_ROUTES.password)
        .set(bearer(login.body.accessToken))
        .send({ currentPassword: 'Second-Password-2', newPassword: 'Third-Password-3' })
        .expect(204);
      await ctx
        .http()
        .post(API_ROUTES.auth.login)
        .send({ email: 'new.user@qi.test', password: 'Third-Password-3' })
        .expect(200);
    });
  });

  describe('MCP server', () => {
    let token: string;
    let tokenId: string;

    it('issues a personal access token once and stores only its hash', async () => {
      const created = await ctx
        .http()
        .post(ACCOUNT_API_ROUTES.tokens)
        .set(bearer(ctx.tokens.tester))
        .send({ name: 'Claude Desktop', expiresInDays: 30 })
        .expect(201);
      token = created.body.token;
      tokenId = created.body.id;
      expect(token).toMatch(/^qi_pat_/);
      const row = await ctx.prisma.apiToken.findUniqueOrThrow({ where: { id: tokenId } });
      expect(row.tokenHash).not.toContain(token);
      const list = await ctx
        .http()
        .get(ACCOUNT_API_ROUTES.tokens)
        .set(bearer(ctx.tokens.tester))
        .expect(200);
      expect(list.body[0]).not.toHaveProperty('token');
      expect(list.body[0]).toMatchObject({ name: 'Claude Desktop', prefix: token.slice(0, 12) });
    });

    it('rejects requests without a valid personal access token', async () => {
      await ctx
        .http()
        .post(MCP_URL)
        .set(MCP_HEADERS)
        .send({ jsonrpc: '2.0', id: 1, method: 'tools/list' })
        .expect(401);
      await mcp('qi_pat_not-a-real-token', 'tools/list').expect(401);
      await mcp(ctx.tokens.tester, 'tools/list').expect(401);
    });

    it('initialises and lists only read-only tools', async () => {
      const init = await mcp(token, 'initialize', {
        protocolVersion: '2025-06-18',
        capabilities: {},
        clientInfo: { name: 'test', version: '1.0.0' },
      }).expect(200);
      expect(init.body.result.serverInfo.name).toBe('quality-intelligence');
      const tools = await mcp(token, 'tools/list').expect(200);
      expect(tools.body.result.tools.map((tool: { name: string }) => tool.name).sort()).toEqual([
        'get_quality_insights',
        'get_release_readiness',
        'get_test_run',
        'get_traceability',
        'list_defects',
        'list_projects',
        'list_requirements',
        'list_skills',
        'list_test_runs',
        'recommend_skills',
      ]);
    });

    it('answers tool calls with project data', async () => {
      const projects = await mcp(token, 'tools/call', {
        name: 'list_projects',
        arguments: {},
      }).expect(200);
      const listed = JSON.parse(projects.body.result.content[0].text);
      expect(listed.map((project: { id: string }) => project.id)).toContain(projectId);
      const matrix = await mcp(token, 'tools/call', {
        name: 'get_traceability',
        arguments: { projectId },
      }).expect(200);
      expect(JSON.parse(matrix.body.result.content[0].text).rows[0]).toMatchObject({
        title: 'Export invoices',
        criteriaCount: 1,
        stage: 'none',
      });
      const invalid = await mcp(token, 'tools/call', {
        name: 'get_traceability',
        arguments: { projectId: 'not-a-uuid' },
      }).expect(200);
      expect(invalid.body.result?.isError ?? invalid.body.error).toBeTruthy();

      const recommended = await mcp(token, 'tools/call', {
        name: 'recommend_skills',
        arguments: {
          projectId,
          stage: 'test-case-generation',
          text: 'Quantity must be between 1 and 10.',
        },
      }).expect(200);
      const route = JSON.parse(recommended.body.result.content[0].text);
      expect(route.selected.map((skill: { slug: string }) => skill.slug)).toContain(
        'boundary-value-analysis',
      );
      const skills = await mcp(token, 'tools/call', {
        name: 'list_skills',
        arguments: { projectId, domain: 'security' },
      }).expect(200);
      const security = JSON.parse(skills.body.result.content[0].text);
      expect(security.length).toBeGreaterThan(5);
      expect(security.every((skill: { domain: string }) => skill.domain === 'security')).toBe(true);
    });

    it('stops working once the token is revoked', async () => {
      await ctx
        .http()
        .delete(ACCOUNT_API_ROUTES.token(tokenId))
        .set(bearer(ctx.tokens.tester))
        .expect(204);
      await mcp(token, 'tools/list').expect(401);
      await ctx
        .http()
        .delete(ACCOUNT_API_ROUTES.token(tokenId))
        .set(bearer(ctx.tokens.tester))
        .expect(404);
    });
  });
});

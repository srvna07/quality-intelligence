import {
  ACCOUNT_API_ROUTES,
  API_BASE_PATH,
  PROJECT_API_ROUTES,
  PROJECT_MESSAGES,
  REQUIREMENT_API_ROUTES,
} from '@quality-intelligence/shared/tokens';
import {
  addProjectMembers,
  bearer,
  closeTestContext,
  contextHeaders,
  createTestContext,
  type TestContext,
} from '../helpers/app';

const MCP_URL = `${API_BASE_PATH}/mcp`;

interface CreatedProject {
  id: string;
  environments: { id: string }[];
}

describe('project access control', () => {
  let ctx: TestContext;
  let hidden: CreatedProject;
  let shared: CreatedProject;
  let testerId: string;
  let engineerRoleId: string;

  const createProject = async (token: string, name: string): Promise<CreatedProject> => {
    const response = await ctx
      .http()
      .post(PROJECT_API_ROUTES.list)
      .set(bearer(token))
      .send({ name, environments: [{ name: 'qa', baseUrl: 'https://qa.example.com' }] })
      .expect(201);
    return response.body;
  };
  const inProject = (token: string, project: CreatedProject) =>
    contextHeaders(token, project.id, project.environments[0].id);

  beforeAll(async () => {
    ctx = await createTestContext();
    testerId = (await ctx.prisma.user.findUniqueOrThrow({ where: { email: 'tester@qi.test' } })).id;
    hidden = await createProject(ctx.tokens.admin, 'Payroll');
    shared = await createProject(ctx.tokens.admin, 'Storefront');
    await addProjectMembers(ctx, shared.id);
    engineerRoleId = (
      await ctx.prisma.role.findFirstOrThrow({ where: { key: 'qa-engineer', scope: 'project' } })
    ).id;
    await ctx.prisma.requirement.create({
      data: { projectId: hidden.id, title: 'Confidential payroll rule' },
    });
  });

  afterAll(async () => {
    await closeTestContext(ctx);
  });

  it('lists only the projects a member belongs to, and all of them for admins', async () => {
    const mine = await ctx.http().get(PROJECT_API_ROUTES.list).set(bearer(ctx.tokens.tester));
    expect(mine.body.map((project: { id: string }) => project.id)).toEqual([shared.id]);
    const all = await ctx.http().get(PROJECT_API_ROUTES.list).set(bearer(ctx.tokens.admin));
    expect(all.body.map((project: { id: string }) => project.id).sort()).toEqual(
      [hidden.id, shared.id].sort(),
    );
  });

  it('hides other projects and refuses their data, and audits the attempt', async () => {
    await ctx
      .http()
      .get(PROJECT_API_ROUTES.detail(hidden.id))
      .set(bearer(ctx.tokens.tester))
      .expect(404);
    const refused = await ctx
      .http()
      .get(REQUIREMENT_API_ROUTES.list)
      .set(inProject(ctx.tokens.tester, hidden))
      .expect(403);
    expect(refused.body.message).toBe(PROJECT_MESSAGES.notMember);
    expect(JSON.stringify(refused.body)).not.toContain('Confidential');
    const audit = await ctx.prisma.auditLog.findFirst({
      where: { action: 'ProjectContext.denied', userId: testerId, projectId: hidden.id },
    });
    expect(audit?.statusCode).toBe(403);
    await ctx
      .http()
      .get(REQUIREMENT_API_ROUTES.list)
      .set(inProject(ctx.tokens.tester, shared))
      .expect(200);
  });

  it('lets a QA lead manage members of their own projects only', async () => {
    const own = await createProject(ctx.tokens.qa_lead, 'Mobile app');
    await ctx
      .http()
      .get(REQUIREMENT_API_ROUTES.list)
      .set(inProject(ctx.tokens.qa_lead, own))
      .expect(200);
    await ctx
      .http()
      .get(REQUIREMENT_API_ROUTES.list)
      .set(inProject(ctx.tokens.tester, own))
      .expect(403);

    const candidates = await ctx
      .http()
      .get(PROJECT_API_ROUTES.memberCandidates(own.id))
      .set(bearer(ctx.tokens.qa_lead))
      .expect(200);
    const emails = candidates.body.map((member: { email: string }) => member.email);
    expect(emails).toContain('tester@qi.test');
    expect(emails).not.toContain('lead@qi.test');
    // Not a member yet: the project does not exist for the tester.
    await ctx
      .http()
      .get(PROJECT_API_ROUTES.memberCandidates(own.id))
      .set(bearer(ctx.tokens.tester))
      .expect(404);

    const added = await ctx
      .http()
      .post(PROJECT_API_ROUTES.members(own.id))
      .set(bearer(ctx.tokens.qa_lead))
      .send({ userIds: [testerId], roleId: engineerRoleId })
      .expect(201);
    expect(added.body.map((member: { email: string }) => member.email)).toContain('tester@qi.test');
    await ctx
      .http()
      .get(REQUIREMENT_API_ROUTES.list)
      .set(inProject(ctx.tokens.tester, own))
      .expect(200);
    await ctx
      .http()
      .post(PROJECT_API_ROUTES.members(own.id))
      .set(bearer(ctx.tokens.qa_lead))
      .send({ userIds: [testerId], roleId: engineerRoleId })
      .expect(409);

    // Testers cannot add people, and leads cannot reach projects they are not in.
    await ctx
      .http()
      .post(PROJECT_API_ROUTES.members(own.id))
      .set(bearer(ctx.tokens.tester))
      .send({ userIds: [testerId], roleId: engineerRoleId })
      .expect(403);
    await ctx
      .http()
      .post(PROJECT_API_ROUTES.members(hidden.id))
      .set(bearer(ctx.tokens.qa_lead))
      .send({ userIds: [testerId], roleId: engineerRoleId })
      .expect(404);

    await ctx
      .http()
      .delete(PROJECT_API_ROUTES.member(own.id, testerId))
      .set(bearer(ctx.tokens.qa_lead))
      .expect(200);
    await ctx
      .http()
      .get(REQUIREMENT_API_ROUTES.list)
      .set(inProject(ctx.tokens.tester, own))
      .expect(403);
  });

  it('applies the same isolation to MCP clients', async () => {
    const created = await ctx
      .http()
      .post(ACCOUNT_API_ROUTES.tokens)
      .set(bearer(ctx.tokens.tester))
      .send({ name: 'IDE agent' })
      .expect(201);
    const call = (name: string, args: Record<string, unknown>) =>
      ctx
        .http()
        .post(MCP_URL)
        .set({
          Accept: 'application/json, text/event-stream',
          Authorization: `Bearer ${created.body.token}`,
        })
        .send({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } })
        .expect(200);

    const projects = await call('list_projects', {});
    const ids = JSON.parse(projects.body.result.content[0].text).map(
      (project: { id: string }) => project.id,
    );
    expect(ids).toContain(shared.id);
    expect(ids).not.toContain(hidden.id);

    const blocked = await call('list_requirements', { projectId: hidden.id });
    expect(blocked.body.result.isError).toBe(true);
    expect(JSON.stringify(blocked.body)).not.toContain('Confidential');
  });
});

import {
  API_ROUTES,
  AUDIT_API_ROUTES,
  DASHBOARD_API_ROUTES,
  PROJECT_API_ROUTES,
  REQUIREMENT_API_ROUTES,
  SKILL_API_ROUTES,
  TEST_DESIGN_API_ROUTES,
  TEST_RUN_API_ROUTES,
  TEST_SCRIPT_API_ROUTES,
} from '@quality-intelligence/shared/tokens';
import {
  bearer,
  closeTestContext,
  addProjectMembers,
  contextHeaders,
  createTestContext,
  type TestContext,
} from '../helpers/app';

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';
type Endpoint = [Method, string];

const MISSING_ID = '00000000-0000-4000-8000-000000000000';
const BAD_ID = 'not-a-uuid';
const ARTIFACT_NAME = 'trace.zip';

const projectScoped = (id: string): Endpoint[] => [
  ['get', REQUIREMENT_API_ROUTES.list],
  ['post', REQUIREMENT_API_ROUTES.list],
  ['get', REQUIREMENT_API_ROUTES.detail(id)],
  ['patch', REQUIREMENT_API_ROUTES.detail(id)],
  ['get', REQUIREMENT_API_ROUTES.azureConnection],
  ['put', REQUIREMENT_API_ROUTES.azureConnection],
  ['post', REQUIREMENT_API_ROUTES.azureImport],
  ['get', TEST_DESIGN_API_ROUTES.analysis(id)],
  ['post', TEST_DESIGN_API_ROUTES.analysis(id)],
  ['post', TEST_DESIGN_API_ROUTES.generateScenarios(id)],
  ['get', TEST_DESIGN_API_ROUTES.scenarios],
  ['patch', TEST_DESIGN_API_ROUTES.scenario(id)],
  ['post', TEST_DESIGN_API_ROUTES.scenarioStatus(id)],
  ['post', TEST_DESIGN_API_ROUTES.generateTestCases(id)],
  ['get', TEST_DESIGN_API_ROUTES.testCases],
  ['get', TEST_DESIGN_API_ROUTES.testCase(id)],
  ['patch', TEST_DESIGN_API_ROUTES.testCase(id)],
  ['post', TEST_DESIGN_API_ROUTES.testCaseStatus(id)],
  ['get', TEST_SCRIPT_API_ROUTES.list],
  ['post', TEST_SCRIPT_API_ROUTES.generate],
  ['get', TEST_SCRIPT_API_ROUTES.detail(id)],
  ['get', TEST_SCRIPT_API_ROUTES.versions(id)],
  ['post', TEST_SCRIPT_API_ROUTES.versions(id)],
  ['post', TEST_SCRIPT_API_ROUTES.heal(id)],
  ['get', TEST_SCRIPT_API_ROUTES.proposals(id)],
  ['post', TEST_SCRIPT_API_ROUTES.approveProposal(id, id)],
  ['post', TEST_SCRIPT_API_ROUTES.rejectProposal(id, id)],
  ['get', TEST_RUN_API_ROUTES.list],
  ['post', TEST_RUN_API_ROUTES.list],
  ['get', TEST_RUN_API_ROUTES.detail(id)],
  ['post', TEST_RUN_API_ROUTES.stop(id)],
  ['get', TEST_RUN_API_ROUTES.artifact(id, ARTIFACT_NAME)],
  ['get', DASHBOARD_API_ROUTES.summary],
];

const global = (id: string): Endpoint[] => [
  ['get', API_ROUTES.auth.me],
  ['get', AUDIT_API_ROUTES.list],
  ['get', PROJECT_API_ROUTES.list],
  ['post', PROJECT_API_ROUTES.list],
  ['get', PROJECT_API_ROUTES.detail(id)],
  ['patch', PROJECT_API_ROUTES.detail(id)],
  ['delete', PROJECT_API_ROUTES.detail(id)],
  ['post', PROJECT_API_ROUTES.environments(id)],
  ['patch', PROJECT_API_ROUTES.environment(id, id)],
  ['delete', PROJECT_API_ROUTES.environment(id, id)],
  ['get', SKILL_API_ROUTES.list],
  ['get', SKILL_API_ROUTES.detail(id)],
  ['get', SKILL_API_ROUTES.versions(id)],
  ['post', SKILL_API_ROUTES.versions(id)],
  ['post', SKILL_API_ROUTES.activate(id)],
  ['post', SKILL_API_ROUTES.deactivate(id)],
  ['post', SKILL_API_ROUTES.rollback(id)],
];

const missingInContext: Endpoint[] = [
  ['get', REQUIREMENT_API_ROUTES.detail(MISSING_ID)],
  ['get', TEST_DESIGN_API_ROUTES.analysis(MISSING_ID)],
  ['post', TEST_DESIGN_API_ROUTES.generateScenarios(MISSING_ID)],
  ['get', TEST_DESIGN_API_ROUTES.testCase(MISSING_ID)],
  ['get', TEST_SCRIPT_API_ROUTES.detail(MISSING_ID)],
  ['get', TEST_SCRIPT_API_ROUTES.versions(MISSING_ID)],
  ['get', TEST_SCRIPT_API_ROUTES.proposals(MISSING_ID)],
  ['get', TEST_RUN_API_ROUTES.detail(MISSING_ID)],
  ['post', TEST_RUN_API_ROUTES.stop(MISSING_ID)],
  ['get', TEST_RUN_API_ROUTES.artifact(MISSING_ID, ARTIFACT_NAME)],
];

const missingGlobal: Endpoint[] = [
  ['get', PROJECT_API_ROUTES.detail(MISSING_ID)],
  ['get', SKILL_API_ROUTES.detail(MISSING_ID)],
  ['get', SKILL_API_ROUTES.versions(MISSING_ID)],
];

/** Checked against a project every test user belongs to (admin, QA lead, QA engineer). */
const adminOnly = (projectId: string): Endpoint[] => [
  ['get', AUDIT_API_ROUTES.list],
  ['delete', PROJECT_API_ROUTES.detail(projectId)],
];

const leadOrAdmin = (projectId: string): Endpoint[] => [
  ['post', PROJECT_API_ROUTES.list],
  ['patch', PROJECT_API_ROUTES.detail(projectId)],
  ['post', PROJECT_API_ROUTES.environments(projectId)],
  ['post', SKILL_API_ROUTES.versions(MISSING_ID)],
  ['post', SKILL_API_ROUTES.activate(MISSING_ID)],
  ['post', SKILL_API_ROUTES.deactivate(MISSING_ID)],
  ['post', SKILL_API_ROUTES.rollback(MISSING_ID)],
];

const label = ([method, path]: Endpoint) => `${method.toUpperCase()} ${path}`;

describe('endpoint matrix', () => {
  let ctx: TestContext;
  let context: (token: string) => Record<string, string>;
  let matrixProjectId: string;

  beforeAll(async () => {
    ctx = await createTestContext();
    const project = await ctx
      .http()
      .post(PROJECT_API_ROUTES.list)
      .set(bearer(ctx.tokens.admin))
      .send({ name: 'Matrix', environments: [{ name: 'dev', baseUrl: 'https://dev.example.com' }] })
      .expect(201);
    await addProjectMembers(ctx, project.body.id);
    matrixProjectId = project.body.id;
    context = (token) => contextHeaders(token, project.body.id, project.body.environments[0].id);
  });

  afterAll(() => closeTestContext(ctx));

  it.each([...projectScoped(MISSING_ID), ...global(MISSING_ID)].map((e) => [label(e), e]))(
    '%s returns 401 without a token',
    async (_name, [method, path]) => {
      await ctx.http()[method](path).expect(401);
    },
  );

  it.each(projectScoped(MISSING_ID).map((e) => [label(e), e]))(
    '%s returns 400 without a project context',
    async (_name, [method, path]) => {
      await ctx.http()[method](path).set(bearer(ctx.tokens.admin)).expect(400);
    },
  );

  it.each(missingInContext.map((e) => [label(e), e]))(
    '%s returns 404 for an unknown id',
    async (_name, [method, path]) => {
      await ctx.http()[method](path).set(context(ctx.tokens.admin)).send({}).expect(404);
    },
  );

  it.each(missingGlobal.map((e) => [label(e), e]))(
    '%s returns 404 for an unknown id',
    async (_name, [method, path]) => {
      await ctx.http()[method](path).set(bearer(ctx.tokens.admin)).expect(404);
    },
  );

  it.each(
    [
      ['get', REQUIREMENT_API_ROUTES.detail(BAD_ID)],
      ['get', TEST_DESIGN_API_ROUTES.testCase(BAD_ID)],
      ['get', TEST_SCRIPT_API_ROUTES.detail(BAD_ID)],
      ['get', TEST_RUN_API_ROUTES.detail(BAD_ID)],
    ].map((e) => [label(e as Endpoint), e as Endpoint]),
  )('%s returns 400 for a malformed id', async (_name, [method, path]) => {
    await ctx.http()[method](path).set(context(ctx.tokens.admin)).expect(400);
  });

  it.each(
    [
      ['get', PROJECT_API_ROUTES.detail(BAD_ID)],
      ['get', SKILL_API_ROUTES.detail(BAD_ID)],
    ].map((e) => [label(e as Endpoint), e as Endpoint]),
  )('%s returns 400 for a malformed id', async (_name, [method, path]) => {
    await ctx.http()[method](path).set(bearer(ctx.tokens.admin)).expect(400);
  });

  it('refuses a QA lead what only administrators may do', async () => {
    for (const [method, path] of adminOnly(matrixProjectId)) {
      await ctx.http()[method](path).set(bearer(ctx.tokens.qa_lead)).send({}).expect(403);
    }
  });

  it('refuses a QA engineer what leads and administrators may do', async () => {
    for (const [method, path] of [...adminOnly(matrixProjectId), ...leadOrAdmin(matrixProjectId)]) {
      await ctx.http()[method](path).set(bearer(ctx.tokens.tester)).send({}).expect(403);
    }
  });

  it('hides projects a user is not a member of (404, not 403)', async () => {
    for (const [method, path] of [
      ['patch', PROJECT_API_ROUTES.detail(MISSING_ID)],
      ['delete', PROJECT_API_ROUTES.detail(MISSING_ID)],
    ] as Endpoint[]) {
      await ctx.http()[method](path).set(bearer(ctx.tokens.tester)).send({}).expect(404);
    }
  });

  it('logs out idempotently without an access token or session cookie', async () => {
    await ctx.http().post(API_ROUTES.auth.logout).expect(204);
  });

  it('lists the scripts of the selected project', async () => {
    const scripts = await ctx
      .http()
      .get(TEST_SCRIPT_API_ROUTES.list)
      .set(context(ctx.tokens.tester))
      .expect(200);
    expect(scripts.body).toEqual([]);
  });
});

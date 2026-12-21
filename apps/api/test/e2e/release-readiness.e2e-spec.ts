import {
  DEFECT_API_ROUTES,
  PROJECT_API_ROUTES,
  QUALITY_API_ROUTES,
} from '@quality-intelligence/shared/tokens';
import {
  addProjectMembers,
  bearer,
  closeTestContext,
  contextHeaders,
  createTestContext,
  type TestContext,
} from '../helpers/app';

describe('release readiness and the approval queue', () => {
  let ctx: TestContext;
  let projectId: string;
  let headers: (token: string) => Record<string, string>;
  let defectId: string;
  let checkoutId: string;

  beforeAll(async () => {
    ctx = await createTestContext();
    const project = await ctx
      .http()
      .post(PROJECT_API_ROUTES.list)
      .set(bearer(ctx.tokens.admin))
      .send({ name: 'Release', environments: [{ name: 'qa', baseUrl: 'https://qa.example.com' }] })
      .expect(201);
    projectId = project.body.id;
    await addProjectMembers(ctx, projectId);
    headers = (token) => contextHeaders(token, projectId, project.body.environments[0].id);

    const checkout = await ctx.prisma.requirement.create({
      data: { projectId, title: 'Checkout with saved card', priority: 'critical' },
    });
    checkoutId = checkout.id;
    const profile = await ctx.prisma.requirement.create({
      data: { projectId, title: 'Edit profile picture', priority: 'low' },
    });
    // The low priority requirement is fully reviewed; the critical one only has drafts.
    const approved = await ctx.prisma.testScenario.create({
      data: {
        projectId,
        requirementId: profile.id,
        title: 'Upload a new picture',
        description: 'Happy path',
        type: 'positive',
        priority: 'low',
        status: 'approved',
      },
    });
    await ctx.prisma.testCase.create({
      data: {
        projectId,
        scenarioId: approved.id,
        title: 'Upload a PNG',
        objective: 'Picture is replaced',
        steps: [],
        testData: [],
        priority: 'low',
        status: 'approved',
      },
    });
    const draft = await ctx.prisma.testScenario.create({
      data: {
        projectId,
        requirementId: checkout.id,
        title: 'Pay with a saved card',
        description: 'Happy path',
        type: 'positive',
        priority: 'critical',
      },
    });
    await ctx.prisma.testCase.create({
      data: {
        projectId,
        scenarioId: draft.id,
        title: 'Charge the default card',
        objective: 'Order is placed',
        steps: [],
        testData: [],
        priority: 'critical',
      },
    });
    const defect = await ctx.prisma.defect.create({
      data: {
        projectId,
        requirementId: checkout.id,
        title: 'Saved card is charged twice',
        summary: 'Double charge',
        severity: 'critical',
        status: 'open',
        origin: 'manual',
      },
    });
    defectId = defect.id;
    await ctx.prisma.defect.create({
      data: {
        projectId,
        title: 'Spinner never stops',
        summary: 'AI draft',
        status: 'draft',
        origin: 'ai',
      },
    });
  });

  afterAll(async () => {
    await closeTestContext(ctx);
  });

  const readiness = () =>
    ctx.http().get(QUALITY_API_ROUTES.releaseReadiness).set(headers(ctx.tokens.tester)).expect(200);

  it('blocks a release with an untested critical requirement and an open critical defect', async () => {
    const response = await readiness();
    expect(response.body.verdict).toBe('blocked');
    const gates = Object.fromEntries(
      response.body.gates.map((gate: { key: string; status: string }) => [gate.key, gate.status]),
    );
    expect(gates).toMatchObject({
      critical_coverage: 'fail',
      open_defects: 'fail',
      pass_rate: 'warn',
      requirement_coverage: 'warn',
      pending_reviews: 'warn',
    });
  });

  it('ranks the riskiest requirement first in the regression list, with reasons', async () => {
    const response = await readiness();
    const [first, second] = response.body.regression;
    expect(first).toMatchObject({ requirementId: checkoutId, automated: false });
    expect(first.reasons).toEqual(
      expect.arrayContaining(['critical priority', '1 open defect', 'not automated']),
    );
    expect(first.riskScore).toBeGreaterThan(second.riskScore);
  });

  it('collects everything waiting for review in one queue', async () => {
    const response = await ctx
      .http()
      .get(QUALITY_API_ROUTES.approvals)
      .set(headers(ctx.tokens.tester))
      .expect(200);
    expect(response.body.counts).toEqual({ scenario: 1, test_case: 1, script_fix: 0, defect: 1 });
    expect(response.body.total).toBe(3);
    const scenario = response.body.items.find((item: { kind: string }) => item.kind === 'scenario');
    expect(scenario).toMatchObject({
      title: 'Pay with a saved card',
      link: { route: '/test-scenarios', param: checkoutId },
    });
  });

  it('improves once the critical defect is resolved', async () => {
    await ctx
      .http()
      .post(DEFECT_API_ROUTES.status(defectId))
      .set(headers(ctx.tokens.qa_lead))
      .send({ status: 'resolved' })
      .expect(200);
    const response = await readiness();
    const gate = response.body.gates.find((item: { key: string }) => item.key === 'open_defects');
    expect(gate.status).toBe('pass');
    // Still blocked: the critical requirement has no approved tests yet.
    expect(response.body.verdict).toBe('blocked');
  });

  it('refuses people outside the project', async () => {
    await ctx.prisma.projectMember.deleteMany({
      where: { projectId, user: { email: 'tester@qi.test' } },
    });
    await ctx
      .http()
      .get(QUALITY_API_ROUTES.releaseReadiness)
      .set(headers(ctx.tokens.tester))
      .expect(403);
  });
});

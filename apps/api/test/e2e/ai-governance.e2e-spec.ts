import {
  AI_JOB_API_ROUTES,
  PROJECT_API_ROUTES,
  REQUIREMENT_API_ROUTES,
  TEST_DESIGN_API_ROUTES,
} from '@quality-intelligence/shared/tokens';
import {
  addProjectMembers,
  bearer,
  closeTestContext,
  contextHeaders,
  createTestContext,
  settleJob,
  type TestContext,
} from '../helpers/app';

// Fake credentials, assembled at runtime so secret scanners do not flag the test source.
const FAKE = {
  github: ['gh', 'p_0123456789abcdefghijABCDEFGHIJ012345'].join(''),
  aws: ['AK', 'IAABCDEFGHIJKLMNOP'].join(''),
  google: ['AI', 'zaSyA1234567890abcdefghijklmnopqrstuv'].join(''),
  gateway: ['s', 'k-abcdefghijklmnopqrstuvwxyz123456'].join(''),
};

describe('AI governance: budgets, cost, retries and redaction', () => {
  let ctx: TestContext;
  let headers: (token: string) => Record<string, string>;
  let requirementId: string;

  beforeAll(async () => {
    ctx = await createTestContext();
    const project = await ctx
      .http()
      .post(PROJECT_API_ROUTES.list)
      .set(bearer(ctx.tokens.admin))
      .send({ name: 'Billing', environments: [{ name: 'qa', baseUrl: 'https://qa.example.com' }] })
      .expect(201);
    await addProjectMembers(ctx, project.body.id);
    headers = (token) => contextHeaders(token, project.body.id, project.body.environments[0].id);
    const requirement = await ctx
      .http()
      .post(REQUIREMENT_API_ROUTES.list)
      .set(headers(ctx.tokens.tester))
      .send({
        title: 'Rotate API keys',
        description: `Admins rotate keys. Example old key: ${FAKE.aws}`,
        acceptanceCriteria: '- A new key is shown once\n- The old key stops working',
        priority: 'high',
        tags: [],
      })
      .expect(201);
    requirementId = requirement.body.id;
  });

  afterAll(async () => {
    await closeTestContext(ctx);
  });

  const analyse = () =>
    ctx.http().post(TEST_DESIGN_API_ROUTES.analysis(requirementId)).set(headers(ctx.tokens.tester));

  it('starts with no budget and lets only leads and admins set one', async () => {
    const initial = await ctx
      .http()
      .get(AI_JOB_API_ROUTES.budget)
      .set(headers(ctx.tokens.tester))
      .expect(200);
    expect(initial.body).toEqual({ monthlyTokenLimit: null, source: 'none', usedThisMonth: 0 });
    await ctx
      .http()
      .put(AI_JOB_API_ROUTES.budget)
      .set(headers(ctx.tokens.tester))
      .send({ monthlyTokenLimit: 100 })
      .expect(403);
    await ctx
      .http()
      .put(AI_JOB_API_ROUTES.budget)
      .set(headers(ctx.tokens.qa_lead))
      .send({ monthlyTokenLimit: -5 })
      .expect(400);
  });

  it('records tokens, estimated cost and redacts secrets from what the model receives', async () => {
    ctx.llm.prompts.length = 0;
    const settled = await analyse()
      .expect(202)
      .then((response) => settleJob(ctx, headers(ctx.tokens.tester), response));
    expect(settled.job.status).toBe('succeeded');
    const job = await ctx
      .http()
      .get(AI_JOB_API_ROUTES.detail(settled.job.id))
      .set(headers(ctx.tokens.tester));
    expect(job.body).toMatchObject({ promptTokens: 100, completionTokens: 50, llmRetries: 0 });
    // 100 input tokens at $0.50 and 50 output tokens at $2.00 per million.
    expect(job.body.costUsd).toBeCloseTo(0.00015, 8);
    const sent = ctx.llm.prompts.map((entry) => entry.prompt).join('\n');
    expect(sent).toContain('Rotate API keys');
    expect(sent).not.toContain(`${FAKE.aws}`);
    expect(sent).toContain('[REDACTED_TOKEN]');

    const page = await ctx
      .http()
      .get(AI_JOB_API_ROUTES.list)
      .set(headers(ctx.tokens.tester))
      .expect(200);
    expect(page.body.totals.costUsd).toBeCloseTo(0.00015, 8);
    expect(page.body.budget.usedThisMonth).toBe(150);
  });

  it('refuses new AI work once the monthly budget is used, until it is raised', async () => {
    const set = await ctx
      .http()
      .put(AI_JOB_API_ROUTES.budget)
      .set(headers(ctx.tokens.qa_lead))
      .send({ monthlyTokenLimit: 150 })
      .expect(200);
    expect(set.body).toEqual({ monthlyTokenLimit: 150, source: 'project', usedThisMonth: 150 });
    const refused = await analyse().expect(429);
    expect(refused.body.message).toContain('AI budget of 150 tokens');

    await ctx
      .http()
      .put(AI_JOB_API_ROUTES.budget)
      .set(headers(ctx.tokens.admin))
      .send({ monthlyTokenLimit: null })
      .expect(200);
    await analyse().expect(202);
  });
});

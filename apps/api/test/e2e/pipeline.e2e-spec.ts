import { WebSocket } from 'ws';
import type { AddressInfo } from 'net';
import {
  ACTIVE_RUN_STATUSES,
  AI_MESSAGES,
  DASHBOARD_API_ROUTES,
  LIVE_RUNS_SOCKET_PATH,
  PROJECT_API_ROUTES,
  REQUIREMENT_API_ROUTES,
  TEST_DESIGN_API_ROUTES,
  TEST_RUN_API_ROUTES,
  TEST_SCRIPT_API_ROUTES,
  type RunStatus,
} from '@quality-intelligence/shared/tokens';
import type { AiJob, RunEvent, TestRunDetail } from '@quality-intelligence/shared/types';
import {
  bearer,
  closeTestContext,
  addProjectMembers,
  contextHeaders,
  createTestContext,
  settleJob,
  type TestContext,
} from '../helpers/app';
import { startStaticSite, type StaticSite } from '../helpers/static-site';

const MISSING_ID = '00000000-0000-4000-8000-000000000000';
const POLL_INTERVAL_MS = 500;
const RUN_WAIT_MS = 90000;

describe('AI pipeline, scripts, runs and healing', () => {
  let ctx: TestContext;
  let site: StaticSite;
  let headers: (token: string) => Record<string, string>;
  let requirementId: string;
  let scenarioId: string;
  let testCaseId: string;
  let scriptId: string;
  let failedRunId: string;

  const waitForRun = async (runId: string): Promise<TestRunDetail> => {
    const deadline = Date.now() + RUN_WAIT_MS;
    while (Date.now() < deadline) {
      const response = await ctx
        .http()
        .get(TEST_RUN_API_ROUTES.detail(runId))
        .set(headers(ctx.tokens.tester));
      if (!ACTIVE_RUN_STATUSES.includes(response.body.status as RunStatus)) return response.body;
      await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
    }
    throw new Error('Run did not finish in time');
  };

  const settle = (response: { body: AiJob }) =>
    settleJob(ctx, headers(ctx.tokens.tester), response);

  beforeAll(async () => {
    ctx = await createTestContext();
    site = await startStaticSite();
    const project = await ctx
      .http()
      .post(PROJECT_API_ROUTES.list)
      .set(bearer(ctx.tokens.admin))
      .send({ name: 'Todos', environments: [{ name: 'qa', baseUrl: site.url }] })
      .expect(201);
    await addProjectMembers(ctx, project.body.id);
    headers = (token) => contextHeaders(token, project.body.id, project.body.environments[0].id);
    const requirement = await ctx
      .http()
      .post(REQUIREMENT_API_ROUTES.list)
      .set(headers(ctx.tokens.tester))
      .send({
        title: 'User can add todos',
        description: 'Typing a todo and pressing Enter adds it.',
        acceptanceCriteria: '- The todo appears in the list',
        priority: 'high',
        tags: [],
      })
      .expect(201);
    requirementId = requirement.body.id;
  });

  afterAll(async () => {
    await site.close();
    await closeTestContext(ctx);
  });

  it('starts with no analysis and analyses on demand', async () => {
    const empty = await ctx
      .http()
      .get(TEST_DESIGN_API_ROUTES.analysis(requirementId))
      .set(headers(ctx.tokens.tester))
      .expect(200);
    expect(empty.body).toEqual({ analysis: null });
    const analysis = await ctx
      .http()
      .post(TEST_DESIGN_API_ROUTES.analysis(requirementId))
      .set(headers(ctx.tokens.tester))
      .expect(202)
      .then(settle);
    expect(analysis.body.content.functionalPoints.length).toBeGreaterThan(0);
  });

  it('generates draft scenarios using the latest analysis', async () => {
    ctx.llm.calls.length = 0;
    const scenarios = await ctx
      .http()
      .post(TEST_DESIGN_API_ROUTES.generateScenarios(requirementId))
      .set(headers(ctx.tokens.tester))
      .send({})
      .expect(202)
      .then(settle);
    expect(ctx.llm.calls).toEqual(['test scenario design']);
    expect(scenarios.body.length).toBe(4);
    expect(
      scenarios.body.every(
        (scenario: { status: string; origin: string }) =>
          scenario.status === 'draft' && scenario.origin === 'ai',
      ),
    ).toBe(true);
    scenarioId = scenarios.body[0].id;
  });

  it('replaces only AI drafts when regenerating and can refresh the analysis', async () => {
    await ctx
      .http()
      .patch(TEST_DESIGN_API_ROUTES.scenario(scenarioId))
      .set(headers(ctx.tokens.tester))
      .send({ title: 'Edited title' })
      .expect(200);
    await ctx
      .http()
      .post(TEST_DESIGN_API_ROUTES.scenarioStatus(scenarioId))
      .set(headers(ctx.tokens.qa_lead))
      .send({ status: 'approved' })
      .expect(200);
    ctx.llm.calls.length = 0;
    const regenerated = await ctx
      .http()
      .post(TEST_DESIGN_API_ROUTES.generateScenarios(requirementId))
      .set(headers(ctx.tokens.tester))
      .send({ refreshAnalysis: true })
      .expect(202)
      .then(settle);
    expect(ctx.llm.calls).toEqual(['requirement analysis', 'test scenario design']);
    expect(regenerated.body.length).toBe(5);
    expect(
      regenerated.body.find((scenario: { id: string }) => scenario.id === scenarioId),
    ).toMatchObject({ title: 'Edited title', status: 'approved' });
  });

  it('enforces review roles, approval before cases, and validation', async () => {
    await ctx
      .http()
      .post(TEST_DESIGN_API_ROUTES.scenarioStatus(scenarioId))
      .set(headers(ctx.tokens.tester))
      .send({ status: 'rejected' })
      .expect(403);
    await ctx
      .http()
      .post(TEST_DESIGN_API_ROUTES.scenarioStatus(scenarioId))
      .set(headers(ctx.tokens.qa_lead))
      .send({ status: 'done' })
      .expect(400);
    const drafts = await ctx
      .http()
      .get(`${TEST_DESIGN_API_ROUTES.scenarios}?status=draft`)
      .set(headers(ctx.tokens.tester))
      .expect(200);
    await ctx
      .http()
      .post(TEST_DESIGN_API_ROUTES.generateTestCases(drafts.body[0].id))
      .set(headers(ctx.tokens.tester))
      .expect(400);
    await ctx
      .http()
      .post(TEST_DESIGN_API_ROUTES.generateTestCases(MISSING_ID))
      .set(headers(ctx.tokens.tester))
      .expect(404);
    await ctx
      .http()
      .patch(TEST_DESIGN_API_ROUTES.scenario(scenarioId))
      .set(headers(ctx.tokens.tester))
      .send({ type: 'unknown' })
      .expect(400);
  });

  it('surfaces AI failures without saving partial data', async () => {
    ctx.llm.failNext = new Error('model timed out');
    const failed = await ctx
      .http()
      .post(TEST_DESIGN_API_ROUTES.generateTestCases(scenarioId))
      .set(headers(ctx.tokens.tester))
      .expect(202)
      .then(settle);
    expect(failed.job).toMatchObject({
      status: 'failed',
      error: { status: 502, message: AI_MESSAGES.failed },
    });
    const cases = await ctx
      .http()
      .get(`${TEST_DESIGN_API_ROUTES.testCases}?scenarioId=${scenarioId}`)
      .set(headers(ctx.tokens.tester))
      .expect(200);
    expect(cases.body).toEqual([]);
  });

  it('generates, edits and approves test cases', async () => {
    const cases = await ctx
      .http()
      .post(TEST_DESIGN_API_ROUTES.generateTestCases(scenarioId))
      .set(headers(ctx.tokens.tester))
      .expect(202)
      .then(settle);
    expect(cases.body).toHaveLength(1);
    testCaseId = cases.body[0].id;
    expect(cases.body[0]).toMatchObject({ scenarioId, requirementId, status: 'draft' });
    const edited = await ctx
      .http()
      .patch(TEST_DESIGN_API_ROUTES.testCase(testCaseId))
      .set(headers(ctx.tokens.tester))
      .send({ steps: [{ action: 'Add Buy milk', expectedResult: 'Buy milk is listed' }] })
      .expect(200);
    expect(edited.body.steps).toHaveLength(1);
    await ctx
      .http()
      .patch(TEST_DESIGN_API_ROUTES.testCase(testCaseId))
      .set(headers(ctx.tokens.tester))
      .send({ steps: [] })
      .expect(400);
    await ctx
      .http()
      .post(TEST_SCRIPT_API_ROUTES.generate)
      .set(headers(ctx.tokens.tester))
      .send({ testCaseId })
      .expect(400);
    await ctx
      .http()
      .post(TEST_DESIGN_API_ROUTES.testCaseStatus(testCaseId))
      .set(headers(ctx.tokens.qa_lead))
      .send({ status: 'approved' })
      .expect(200);
    await ctx
      .http()
      .get(TEST_DESIGN_API_ROUTES.testCase(MISSING_ID))
      .set(headers(ctx.tokens.tester))
      .expect(404);
  });

  it('plans and generates a versioned script', async () => {
    ctx.llm.calls.length = 0;
    const script = await ctx
      .http()
      .post(TEST_SCRIPT_API_ROUTES.generate)
      .set(headers(ctx.tokens.tester))
      .send({ testCaseId })
      .expect(202)
      .then(settle);
    scriptId = script.body.id;
    expect(ctx.llm.calls).toEqual(['planner turn', 'script generator']);
    expect(script.body).toMatchObject({
      fileName: 'test_add_todo_item.py',
      currentVersion: 1,
      currentSource: 'generated',
    });
    expect(script.body.code).toContain('get_by_role');

    const manual = await ctx
      .http()
      .post(TEST_SCRIPT_API_ROUTES.versions(scriptId))
      .set(headers(ctx.tokens.tester))
      .send({ code: script.body.code, changeNote: 'reviewed' })
      .expect(201);
    expect(manual.body).toMatchObject({ currentVersion: 2, currentSource: 'manual' });
    const versions = await ctx
      .http()
      .get(TEST_SCRIPT_API_ROUTES.versions(scriptId))
      .set(headers(ctx.tokens.tester))
      .expect(200);
    expect(versions.body.map((version: { source: string }) => version.source)).toEqual([
      'manual',
      'generated',
    ]);
    expect(versions.body[1].exploration).toEqual([]);
    await ctx
      .http()
      .post(TEST_SCRIPT_API_ROUTES.versions(scriptId))
      .set(headers(ctx.tokens.tester))
      .send({ code: '' })
      .expect(400);
    await ctx
      .http()
      .get(TEST_SCRIPT_API_ROUTES.detail(MISSING_ID))
      .set(headers(ctx.tokens.tester))
      .expect(404);
  });

  it('runs the script for real, streams live events and records the failure', async () => {
    const run = await ctx
      .http()
      .post(TEST_RUN_API_ROUTES.list)
      .set(headers(ctx.tokens.tester))
      .send({ scriptId })
      .expect(201);
    failedRunId = run.body.id;

    const server = ctx.app.getHttpServer();
    if (!server.listening)
      await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;
    const events: RunEvent[] = await new Promise((resolve) => {
      const received: RunEvent[] = [];
      const socket = new WebSocket(
        `ws://127.0.0.1:${port}${LIVE_RUNS_SOCKET_PATH}?token=${ctx.tokens.tester}&runId=${failedRunId}`,
      );
      socket.on('message', (data) => {
        const event = JSON.parse(String(data)) as RunEvent;
        received.push(event);
        if (event.type === 'done') {
          socket.close();
          resolve(received);
        }
      });
    });
    const types = new Set(events.map((event) => event.type));
    expect(types).toEqual(new Set(['status', 'log', 'frame', 'step', 'artifact', 'done']));
    expect(events.at(-1)).toEqual({ type: 'done', status: 'failed' });

    const detail = await waitForRun(failedRunId);
    expect(detail.status).toBe('failed');
    expect(detail.failure?.message).toContain('Buy bread');
    expect(detail.steps.map(({ title, status }) => [title, status])).toEqual([
      ['Open the todo page', 'passed'],
      ['Add Buy milk', 'passed'],
      ['See the new todo in the list', 'failed'],
      ['test_add_todo_item', 'failed'],
    ]);
    expect(detail.artifacts.map((artifact) => artifact.name).sort()).toEqual([
      'failure.png',
      'final.png',
      'trace.zip',
      'video.webm',
    ]);
    await ctx
      .http()
      .get(TEST_RUN_API_ROUTES.artifact(failedRunId, 'trace.zip'))
      .set(headers(ctx.tokens.tester))
      .expect(200);
    await ctx
      .http()
      .get(TEST_RUN_API_ROUTES.artifact(failedRunId, 'secret.txt'))
      .set(headers(ctx.tokens.tester))
      .expect(404);
    await ctx
      .http()
      .post(TEST_RUN_API_ROUTES.stop(failedRunId))
      .set(headers(ctx.tokens.tester))
      .expect(400);
  });

  it('rejects live sockets without a valid token', async () => {
    const server = ctx.app.getHttpServer();
    const { port } = server.address() as AddressInfo;
    const code = await new Promise<number>((resolve) => {
      const socket = new WebSocket(
        `ws://127.0.0.1:${port}${LIVE_RUNS_SOCKET_PATH}?token=bad&runId=${failedRunId}`,
      );
      socket.on('close', (closeCode) => resolve(closeCode));
    });
    expect(code).toBe(1008);
  });

  it('heals the failure through an approved proposal, and the rerun passes', async () => {
    const proposal = await ctx
      .http()
      .post(TEST_SCRIPT_API_ROUTES.heal(scriptId))
      .set(headers(ctx.tokens.tester))
      .send({ runId: failedRunId })
      .expect(202)
      .then(settle);
    expect(proposal.body).toMatchObject({ status: 'pending', confidence: 'high', baseVersion: 2 });
    expect(proposal.body.proposedCode).toContain('Buy milk');

    await ctx
      .http()
      .post(TEST_SCRIPT_API_ROUTES.approveProposal(scriptId, proposal.body.id))
      .set(headers(ctx.tokens.tester))
      .expect(403);
    const healed = await ctx
      .http()
      .post(TEST_SCRIPT_API_ROUTES.approveProposal(scriptId, proposal.body.id))
      .set(headers(ctx.tokens.qa_lead))
      .expect(200);
    expect(healed.body).toMatchObject({
      currentVersion: 3,
      currentSource: 'healed',
      pendingProposals: 0,
    });
    await ctx
      .http()
      .post(TEST_SCRIPT_API_ROUTES.rejectProposal(scriptId, proposal.body.id))
      .set(headers(ctx.tokens.qa_lead))
      .expect(400);

    const rerun = await ctx
      .http()
      .post(TEST_RUN_API_ROUTES.list)
      .set(headers(ctx.tokens.tester))
      .send({ scriptId })
      .expect(201);
    const detail = await waitForRun(rerun.body.id);
    expect(detail.status).toBe('passed');
    expect(detail.scriptVersion).toBe(3);
    expect(detail.steps.every((step) => step.status === 'passed')).toBe(true);
    await ctx
      .http()
      .post(TEST_SCRIPT_API_ROUTES.heal(scriptId))
      .set(headers(ctx.tokens.tester))
      .send({ runId: rerun.body.id })
      .expect(400);
  });

  it('pages run history and stops a queued run', async () => {
    const page = await ctx
      .http()
      .get(`${TEST_RUN_API_ROUTES.list}?pageSize=1`)
      .set(headers(ctx.tokens.tester))
      .expect(200);
    expect(page.body).toMatchObject({ total: 2, page: 1, pageSize: 1 });
    expect(page.body.items).toHaveLength(1);
    const run = await ctx
      .http()
      .post(TEST_RUN_API_ROUTES.list)
      .set(headers(ctx.tokens.tester))
      .send({ scriptId })
      .expect(201);
    const stopped = await ctx
      .http()
      .post(TEST_RUN_API_ROUTES.stop(run.body.id))
      .set(headers(ctx.tokens.tester))
      .expect(200);
    expect(['stopped', 'running']).toContain(stopped.body.status);
    const final = await waitForRun(run.body.id);
    expect(final.status).toBe('stopped');
    await ctx
      .http()
      .post(TEST_RUN_API_ROUTES.list)
      .set(headers(ctx.tokens.tester))
      .send({ scriptId: MISSING_ID })
      .expect(404);
    await ctx
      .http()
      .get(`${TEST_RUN_API_ROUTES.list}?status=bogus`)
      .set(headers(ctx.tokens.tester))
      .expect(400);
    await ctx.http().get(TEST_RUN_API_ROUTES.list).expect(401);
  });

  it('sorts run history by duration and rejects unknown sort fields', async () => {
    const durations = async (order: string) => {
      const response = await ctx
        .http()
        .get(`${TEST_RUN_API_ROUTES.list}?sort=durationMs&order=${order}`)
        .set(headers(ctx.tokens.tester))
        .expect(200);
      return response.body.items
        .map((item: { durationMs: number | null }) => item.durationMs)
        .filter((value: number | null) => value !== null);
    };
    const ascending = await durations('asc');
    expect(ascending.length).toBeGreaterThan(1);
    expect(ascending).toEqual([...ascending].sort((a, b) => a - b));
    expect(await durations('desc')).toEqual([...ascending].reverse());
    await ctx
      .http()
      .get(`${TEST_RUN_API_ROUTES.list}?sort=title`)
      .set(headers(ctx.tokens.tester))
      .expect(400);
  });

  it('summarises the pipeline on the dashboard', async () => {
    const summary = await ctx
      .http()
      .get(DASHBOARD_API_ROUTES.summary)
      .set(headers(ctx.tokens.tester))
      .expect(200);
    expect(summary.body.counts).toMatchObject({
      requirements: 1,
      approvedTestCases: 1,
      scripts: 1,
      runs: 3,
    });
    expect(summary.body.coveragePercent).toBe(100);
    expect(summary.body.passRatePercent).toBe(50);
    expect(summary.body.flakyScripts).toBe(1);
    expect(summary.body.failing).toEqual([]);
    expect(summary.body.recentRuns.length).toBe(3);
    expect(summary.body.trend.at(-1)).toMatchObject({ passed: 1, failed: 1 });
    await ctx.http().get(DASHBOARD_API_ROUTES.summary).expect(401);
  });
});

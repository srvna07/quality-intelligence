import { vi, type MockInstance } from 'vitest';
import {
  DEFECT_API_ROUTES,
  INTEGRATION_API_ROUTES,
  PROJECT_API_ROUTES,
  REQUIREMENT_API_ROUTES,
} from '@quality-intelligence/shared/tokens';
import type { AiJob } from '@quality-intelligence/shared/types';
import {
  bearer,
  closeTestContext,
  addProjectMembers,
  contextHeaders,
  createTestContext,
  settleJob,
  type TestContext,
} from '../helpers/app';

const GITHUB = 'https://api.github.com';
const AZURE_ORG = 'https://dev.azure.com/acme-test';
const AZURE_PROJECT = `${AZURE_ORG}/Shop`;

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...headers },
  });

const issue = (number: number, extra: Record<string, unknown> = {}) => ({
  number,
  title: `Issue ${number}`,
  body: '',
  state: 'open',
  html_url: `https://github.com/acme/shop/issues/${number}`,
  updated_at: '2026-12-01T10:00:00Z',
  labels: [],
  comments: 0,
  ...extra,
});

interface Recorded {
  method: string;
  url: string;
  body: unknown;
  headers: Headers;
}

/** A small fake of the GitHub and Azure DevOps REST APIs, recording what was sent. */
function fakeTrackers() {
  const calls: Recorded[] = [];
  const state = {
    githubToken: 'ghp_valid',
    rateLimited: false,
    severityRejected: false,
    duplicateSearch: [] as unknown[],
  };
  const handler = async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
    calls.push({ method, url, body, headers });

    if (url.startsWith(GITHUB)) {
      if (headers.get('authorization') !== `Bearer ${state.githubToken}`) {
        return json({ message: 'Bad credentials' }, 401);
      }
      if (state.rateLimited) {
        return json({ message: 'API rate limit exceeded' }, 403, {
          'x-ratelimit-remaining': '0',
          'x-ratelimit-reset': String(Math.floor(Date.now() / 1000) + 3600),
        });
      }
      const path = url.slice(GITHUB.length);
      if (path === '/user') return json({ login: 'octocat' }, 200, { 'x-oauth-scopes': 'repo' });
      if (path === '/repos/acme/shop') {
        return json({
          full_name: 'acme/shop',
          has_issues: true,
          permissions: { pull: true, push: true },
        });
      }
      if (path.startsWith('/repos/acme/shop/issues?') && !path.includes('page=2')) {
        return json(
          [
            issue(12, {
              title: 'Shopper can pay with a saved card',
              body: 'As a shopper I pay faster. Related to #7.\n\n## Acceptance criteria\n- Saved card is charged\n- Declined card shows an error\n\n## Notes\nnone',
              labels: [{ name: 'user story' }, { name: 'priority: high' }],
              comments: 1,
              sub_issues_summary: { total: 1 },
            }),
            issue(13, { body: '- [ ] Export works\n- [x] Import works', labels: ['task'] }),
            issue(14, { pull_request: { url: 'x' } }),
          ],
          200,
          { link: `<${GITHUB}/repos/acme/shop/issues?state=open&page=2>; rel="next"` },
        );
      }
      if (path.includes('/repos/acme/shop/issues?') && path.includes('page=2')) {
        return json([issue(15, { labels: [{ name: 'bug' }, { name: 'critical' }] })]);
      }
      if (path.startsWith('/repos/acme/shop/issues/12/comments')) {
        return json([
          {
            body: 'Retry charged twice',
            created_at: '2026-12-02T09:00:00Z',
            user: { login: 'sam' },
          },
        ]);
      }
      if (path === '/repos/acme/shop/issues/12/sub_issues')
        return json([issue(20, { title: 'Card form' })]);
      if (path.startsWith('/search/issues')) return json({ items: state.duplicateSearch });
      if (path === '/repos/acme/shop/issues/30') {
        return json(issue(30, { title: 'Checkout total shows zero', state: 'closed' }));
      }
      if (path === '/repos/acme/shop/issues' && method === 'POST') {
        return json({ ...issue(99), html_url: 'https://github.com/acme/shop/issues/99' }, 201);
      }
      return json({ message: 'Not Found' }, 404);
    }

    if (url.startsWith(AZURE_ORG)) {
      if (
        headers.get('authorization') !== `Basic ${Buffer.from(':azure-pat').toString('base64')}`
      ) {
        return new Response('<html>sign in</html>', {
          status: 203,
          headers: { 'content-type': 'text/html' },
        });
      }
      const path = url.split('?')[0];
      if (path === `${AZURE_ORG}/_apis/projects/Shop`) return json({ name: 'Shop' });
      if (path === `${AZURE_ORG}/_apis/connectionData`) {
        return json({ authenticatedUser: { providerDisplayName: 'Ada Lovelace' } });
      }
      if (path === `${AZURE_PROJECT}/_apis/wit/wiql`) {
        return json({ workItems: [{ id: 201 }, { id: 202 }, { id: 203 }] });
      }
      if (path === `${AZURE_PROJECT}/_apis/wit/workitemsbatch`) {
        return json({
          value: [
            {
              id: 201,
              fields: {
                'System.Title': 'Checkout supports discount codes',
                'System.WorkItemType': 'Feature',
                'System.State': 'Active',
                'System.ChangedDate': '2026-12-03T10:00:00Z',
                'System.Description': '<p>Codes reduce the total</p>',
                'Microsoft.VSTS.Common.AcceptanceCriteria': '<ul><li>Valid code applies</li></ul>',
                'Microsoft.VSTS.Common.Priority': 2,
                'System.Tags': 'checkout',
              },
              relations: [
                {
                  rel: 'System.LinkTypes.Hierarchy-Reverse',
                  url: `${AZURE_ORG}/_apis/wit/workItems/100`,
                },
                { rel: 'AttachedFile', url: `${AZURE_ORG}/_apis/wit/attachments/abc` },
              ],
            },
            {
              id: 202,
              fields: {
                'System.Title': 'Discount applied twice',
                'System.WorkItemType': 'Bug',
                'System.State': 'New',
                'Microsoft.VSTS.TCM.ReproSteps': '<ol><li>Apply code</li><li>Refresh</li></ol>',
              },
            },
            {
              id: 203,
              fields: { 'System.Title': 'A test case', 'System.WorkItemType': 'Test Case' },
            },
          ],
        });
      }
      if (path.endsWith('/comments')) {
        return json({
          comments: [
            {
              text: '<p>Seen in <b>prod</b></p>',
              createdDate: '2026-12-04T10:00:00Z',
              createdBy: { displayName: 'Lin' },
            },
          ],
        });
      }
      if (path === `${AZURE_PROJECT}/_apis/wit/workitems/$Bug` && method === 'POST') {
        const patch = body as { path: string }[];
        if (state.severityRejected && patch.some((op) => op.path.endsWith('Severity'))) {
          return json(
            { message: 'TF51535: Cannot find field Microsoft.VSTS.Common.Severity.' },
            400,
          );
        }
        return json({
          id: 777,
          _links: { html: { href: `${AZURE_PROJECT}/_workitems/edit/777` } },
        });
      }
      return json({ message: 'not found' }, 404);
    }
    throw new Error(`Unexpected request to ${url}`);
  };
  return { calls, state, handler };
}

describe('integrations: GitHub and Azure DevOps connectors on one engine', () => {
  let ctx: TestContext;
  let headers: (token: string) => Record<string, string>;
  let fetchMock: MockInstance;
  let trackers: ReturnType<typeof fakeTrackers>;
  let githubId: string;
  let azureId: string;
  let storyId: string;
  let featureId: string;

  const settle = (response: { body: AiJob }) =>
    settleJob(ctx, headers(ctx.tokens.tester), response);

  const githubInput = {
    provider: 'github',
    config: { owner: 'acme', repo: 'shop' },
    token: 'ghp_valid',
  };

  beforeAll(async () => {
    ctx = await createTestContext();
    const project = await ctx
      .http()
      .post(PROJECT_API_ROUTES.list)
      .set(bearer(ctx.tokens.admin))
      .send({ name: 'Shop', environments: [{ name: 'qa', baseUrl: 'https://shop.example.com' }] })
      .expect(201);
    await addProjectMembers(ctx, project.body.id);
    headers = (token) => contextHeaders(token, project.body.id, project.body.environments[0].id);
    trackers = fakeTrackers();
    fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(trackers.handler);
  });

  afterAll(async () => {
    fetchMock.mockRestore();
    await closeTestContext(ctx);
  });

  describe('GitHub', () => {
    it('limits connecting to admins and QA leads and checks the token first', async () => {
      await ctx
        .http()
        .post(INTEGRATION_API_ROUTES.list)
        .set(headers(ctx.tokens.tester))
        .send(githubInput)
        .expect(403);
      await ctx
        .http()
        .post(INTEGRATION_API_ROUTES.list)
        .set(headers(ctx.tokens.qa_lead))
        .send({ ...githubInput, token: 'ghp_wrong' })
        .expect(502);
      await ctx
        .http()
        .post(INTEGRATION_API_ROUTES.list)
        .set(headers(ctx.tokens.qa_lead))
        .send({ ...githubInput, config: { owner: 'acme', repo: '../etc' } })
        .expect(400);
      const draft = await ctx
        .http()
        .post(INTEGRATION_API_ROUTES.testDraft)
        .set(headers(ctx.tokens.qa_lead))
        .send(githubInput)
        .expect(200);
      expect(draft.body).toMatchObject({
        ok: true,
        accountName: 'octocat',
        permissions: ['pull', 'push'],
      });
    });

    it('connects, stores the token encrypted and never returns it', async () => {
      const created = await ctx
        .http()
        .post(INTEGRATION_API_ROUTES.list)
        .set(headers(ctx.tokens.qa_lead))
        .send(githubInput)
        .expect(201);
      githubId = created.body.id;
      expect(created.body).toMatchObject({
        provider: 'github',
        name: 'acme/shop',
        externalKey: 'acme/shop',
        status: 'connected',
        accountName: 'octocat',
        hasToken: true,
        webUrl: 'https://github.com/acme/shop',
      });
      expect(JSON.stringify(created.body)).not.toContain('ghp_valid');
      const row = await ctx.prisma.integration.findUniqueOrThrow({ where: { id: githubId } });
      expect(row.secretEncrypted).not.toContain('ghp_valid');
      await ctx
        .http()
        .post(INTEGRATION_API_ROUTES.list)
        .set(headers(ctx.tokens.qa_lead))
        .send(githubInput)
        .expect(409);
    });

    it('syncs issues across pages with criteria, comments, labels and links, skipping pull requests', async () => {
      const result = await ctx
        .http()
        .post(INTEGRATION_API_ROUTES.sync(githubId))
        .set(headers(ctx.tokens.tester))
        .send({ state: 'open' })
        .expect(200);
      expect(result.body).toEqual({
        fetched: 3,
        created: 3,
        updated: 0,
        skipped: 0,
        truncated: false,
      });

      const items = await ctx
        .http()
        .get(`${REQUIREMENT_API_ROUTES.list}?source=github`)
        .set(headers(ctx.tokens.tester))
        .expect(200);
      expect(items.body).toHaveLength(3);
      const story = items.body.find((item: { externalId: string }) => item.externalId === '12');
      storyId = story.id;
      expect(story).toMatchObject({
        title: 'Shopper can pay with a saved card',
        workItemType: 'User Story',
        priority: 'high',
        externalState: 'open',
        acceptanceCriteria: '- Saved card is charged\n- Declined card shows an error',
        integrationId: githubId,
        comments: [{ author: 'sam', body: 'Retry charged twice' }],
      });
      expect(story.description).not.toContain('Acceptance criteria');
      expect(story.relations).toEqual([
        {
          type: 'child',
          externalId: '20',
          title: 'Card form',
          url: 'https://github.com/acme/shop/issues/20',
        },
        {
          type: 'mentions',
          externalId: '7',
          title: null,
          url: 'https://github.com/acme/shop/issues/7',
        },
      ]);
      const task = items.body.find((item: { externalId: string }) => item.externalId === '13');
      expect(task).toMatchObject({
        workItemType: 'Task',
        acceptanceCriteria: '- Export works\n- Import works',
      });
      const bug = items.body.find((item: { externalId: string }) => item.externalId === '15');
      expect(bug).toMatchObject({ workItemType: 'Bug', priority: 'critical' });

      const again = await ctx
        .http()
        .post(INTEGRATION_API_ROUTES.sync(githubId))
        .set(headers(ctx.tokens.tester))
        .send({})
        .expect(200);
      expect(again.body).toMatchObject({ created: 0, updated: 3 });
      const list = await ctx
        .http()
        .get(INTEGRATION_API_ROUTES.list)
        .set(headers(ctx.tokens.tester))
        .expect(200);
      expect(list.body[0]).toMatchObject({ workItemCount: 3, lastSyncSummary: { updated: 3 } });
    });

    it('assesses a synced work item with the shared AI engine', async () => {
      const { body: assessment, job } = await ctx
        .http()
        .post(INTEGRATION_API_ROUTES.assess(storyId))
        .set(headers(ctx.tokens.tester))
        .expect(202)
        .then(settle);
      expect(job.kind).toBe('assessment');
      expect(assessment).toMatchObject({ requirementId: storyId, riskLevel: 'medium' });
      const prompt = ctx.llm.prompts.find((item) => item.label === 'work item assessment')?.prompt;
      expect(prompt).toContain('Retry charged twice');
      expect(prompt).toContain('"type": "User Story"');
    });

    it('finds duplicates in GitHub and only keeps candidates that were offered', async () => {
      const defect = await ctx
        .http()
        .post(DEFECT_API_ROUTES.list)
        .set(headers(ctx.tokens.tester))
        .send({
          title: 'Checkout total shows zero after saved card payment',
          summary: 'Total is $0',
          stepsToReproduce: ['Pay with saved card'],
          severity: 'high',
          priority: 'high',
          requirementId: storyId,
        })
        .expect(201);
      trackers.state.duplicateSearch = [
        issue(30, { title: 'Checkout total shows zero', state: 'closed' }),
      ];
      ctx.llm.overrides.set('duplicate detection', {
        candidates: [
          { key: 'remote:30', similarity: 92, confidence: 'high', reason: 'Same zero total' },
          { key: 'remote:999', similarity: 99, confidence: 'high', reason: 'Invented' },
        ],
        isLikelyDuplicate: true,
        summary: 'Link to #30 instead of raising a new bug.',
      });
      const report = await ctx
        .http()
        .post(INTEGRATION_API_ROUTES.duplicates(defect.body.id))
        .set(headers(ctx.tokens.tester))
        .send({})
        .expect(200);
      ctx.llm.overrides.delete('duplicate detection');
      expect(report.body).toMatchObject({
        integrationId: githubId,
        isLikelyDuplicate: true,
        searched: 1,
      });
      expect(report.body.candidates).toEqual([
        {
          key: 'remote:30',
          source: 'remote',
          title: 'Checkout total shows zero',
          url: 'https://github.com/acme/shop/issues/30',
          state: 'closed',
          similarity: 92,
          confidence: 'high',
          reason: 'Same zero total',
        },
      ]);
      const search = trackers.calls.find((call) => call.url.includes('/search/issues'));
      expect(decodeURIComponent(search?.url ?? '')).toContain('repo:acme/shop is:issue');

      await ctx
        .http()
        .post(INTEGRATION_API_ROUTES.link(defect.body.id))
        .set(headers(ctx.tokens.tester))
        .send({ integrationId: githubId, externalNumber: 30 })
        .expect(403);
      const linked = await ctx
        .http()
        .post(INTEGRATION_API_ROUTES.link(defect.body.id))
        .set(headers(ctx.tokens.qa_lead))
        .send({ integrationId: githubId, externalNumber: 30 })
        .expect(200);
      expect(linked.body).toMatchObject({ externalId: '30', integrationProvider: 'github' });
    });

    it('raises a reviewed defect as a GitHub issue linked to its source issue, once', async () => {
      const defect = await ctx
        .http()
        .post(DEFECT_API_ROUTES.list)
        .set(headers(ctx.tokens.tester))
        .send({
          title: 'Saved card is charged twice on retry',
          summary: 'Retrying after a timeout charges the card again.',
          stepsToReproduce: ['Pay with a saved card', 'Retry after the timeout'],
          expectedResult: 'One charge',
          actualResult: 'Two charges',
          severity: 'critical',
          priority: 'high',
          requirementId: storyId,
        })
        .expect(201);
      await ctx
        .http()
        .post(INTEGRATION_API_ROUTES.raise(defect.body.id))
        .set(headers(ctx.tokens.tester))
        .send({})
        .expect(403);
      const raised = await ctx
        .http()
        .post(INTEGRATION_API_ROUTES.raise(defect.body.id))
        .set(headers(ctx.tokens.qa_lead))
        .send({})
        .expect(200);
      expect(raised.body).toMatchObject({
        integrationId: githubId,
        externalId: '99',
        externalUrl: 'https://github.com/acme/shop/issues/99',
      });
      const created = trackers.calls.find(
        (call) => call.method === 'POST' && call.url === `${GITHUB}/repos/acme/shop/issues`,
      );
      const body = created?.body as { title: string; body: string; labels: string[] };
      expect(body.title).toBe('Saved card is charged twice on retry');
      expect(body.labels).toEqual(['bug', 'severity: critical', 'priority: high']);
      expect(body.body).toContain('1. Pay with a saved card');
      expect(body.body).toContain(
        '**Source requirement:** #12 (Shopper can pay with a saved card)',
      );
      expect(body.body).toContain(`QI-${defect.body.id.slice(0, 8)}`);

      await ctx
        .http()
        .post(INTEGRATION_API_ROUTES.raise(defect.body.id))
        .set(headers(ctx.tokens.qa_lead))
        .send({})
        .expect(400);
    });

    it('does not raise unreviewed drafts', async () => {
      const draft = await ctx.prisma.defect.create({
        data: {
          projectId: (await ctx.prisma.integration.findUniqueOrThrow({ where: { id: githubId } }))
            .projectId,
          title: 'Draft',
          summary: 'From the agent',
          status: 'draft',
          origin: 'ai',
          requirementId: storyId,
        },
      });
      await ctx
        .http()
        .post(INTEGRATION_API_ROUTES.raise(draft.id))
        .set(headers(ctx.tokens.qa_lead))
        .send({})
        .expect(400);
    });

    it('reports rate limits as 429 and marks the connection', async () => {
      trackers.state.rateLimited = true;
      const response = await ctx
        .http()
        .post(INTEGRATION_API_ROUTES.sync(githubId))
        .set(headers(ctx.tokens.tester))
        .send({})
        .expect(429);
      trackers.state.rateLimited = false;
      expect(response.body.message).toContain('rate limit');
      const row = await ctx.prisma.integration.findUniqueOrThrow({ where: { id: githubId } });
      expect(row.status).toBe('error');
    });

    it('disconnects, refuses to sync, then reconnects with a new token', async () => {
      const disconnected = await ctx
        .http()
        .post(INTEGRATION_API_ROUTES.disconnect(githubId))
        .set(headers(ctx.tokens.qa_lead))
        .expect(200);
      expect(disconnected.body).toMatchObject({ status: 'disconnected', hasToken: false });
      await ctx
        .http()
        .post(INTEGRATION_API_ROUTES.sync(githubId))
        .set(headers(ctx.tokens.tester))
        .send({})
        .expect(400);
      trackers.state.githubToken = 'ghp_rotated';
      const reconnected = await ctx
        .http()
        .post(INTEGRATION_API_ROUTES.reconnect(githubId))
        .set(headers(ctx.tokens.qa_lead))
        .send({ token: 'ghp_rotated' })
        .expect(200);
      expect(reconnected.body).toMatchObject({ status: 'connected', hasToken: true });
      const tested = await ctx
        .http()
        .post(INTEGRATION_API_ROUTES.test(githubId))
        .set(headers(ctx.tokens.tester))
        .expect(200);
      expect(tested.body.ok).toBe(true);
    });
  });

  describe('Azure DevOps', () => {
    const azureInput = {
      provider: 'azure_devops',
      config: { organizationUrl: AZURE_ORG, azureProject: 'Shop' },
      token: 'azure-pat',
    };

    it('rejects a bad PAT (Azure answers with a sign-in page) and non-Azure hosts', async () => {
      await ctx
        .http()
        .post(INTEGRATION_API_ROUTES.list)
        .set(headers(ctx.tokens.qa_lead))
        .send({ ...azureInput, token: 'wrong' })
        .expect(502);
      await ctx
        .http()
        .post(INTEGRATION_API_ROUTES.list)
        .set(headers(ctx.tokens.qa_lead))
        .send({
          ...azureInput,
          config: { ...azureInput.config, organizationUrl: 'https://evil.example.com' },
        })
        .expect(400);
    });

    it('connects next to GitHub and syncs epics, features and bugs with links and comments', async () => {
      const created = await ctx
        .http()
        .post(INTEGRATION_API_ROUTES.list)
        .set(headers(ctx.tokens.admin))
        .send(azureInput)
        .expect(201);
      azureId = created.body.id;
      expect(created.body).toMatchObject({ name: 'acme-test/Shop', accountName: 'Ada Lovelace' });

      const result = await ctx
        .http()
        .post(INTEGRATION_API_ROUTES.sync(azureId))
        .set(headers(ctx.tokens.tester))
        .send({ state: 'open' })
        .expect(200);
      expect(result.body).toMatchObject({ fetched: 2, created: 2, skipped: 1 });
      const wiql = trackers.calls.find((call) =>
        call.url.startsWith(`${AZURE_PROJECT}/_apis/wit/wiql`),
      );
      expect((wiql?.body as { query: string }).query).toContain("'Epic', 'Feature', 'User Story'");
      expect((wiql?.body as { query: string }).query).toContain('[System.State] NOT IN');

      const items = await ctx
        .http()
        .get(`${REQUIREMENT_API_ROUTES.list}?integrationId=${azureId}`)
        .set(headers(ctx.tokens.tester))
        .expect(200);
      const feature = items.body.find((item: { externalId: string }) => item.externalId === '201');
      featureId = feature.id;
      expect(feature).toMatchObject({
        source: 'azure_devops',
        workItemType: 'Feature',
        priority: 'high',
        acceptanceCriteria: '- Valid code applies',
        externalState: 'Active',
        comments: [{ author: 'Lin', body: 'Seen in prod' }],
        relations: [
          {
            type: 'parent',
            externalId: '100',
            title: null,
            url: `${AZURE_PROJECT}/_workitems/edit/100`,
          },
        ],
      });
      const bug = items.body.find((item: { externalId: string }) => item.externalId === '202');
      expect(bug).toMatchObject({ workItemType: 'Bug', description: '- Apply code\n- Refresh' });
    });

    it('raises an Azure DevOps Bug linked to the source work item, adapting to the process', async () => {
      trackers.state.severityRejected = true;
      const defect = await ctx
        .http()
        .post(DEFECT_API_ROUTES.list)
        .set(headers(ctx.tokens.tester))
        .send({
          title: 'Discount <b>code</b> ignored',
          summary: 'The total does not change.',
          stepsToReproduce: ['Apply code SAVE10'],
          severity: 'high',
          priority: 'critical',
          requirementId: featureId,
        })
        .expect(201);
      const raised = await ctx
        .http()
        .post(INTEGRATION_API_ROUTES.raise(defect.body.id))
        .set(headers(ctx.tokens.qa_lead))
        .send({})
        .expect(200);
      trackers.state.severityRejected = false;
      expect(raised.body).toMatchObject({
        integrationId: azureId,
        integrationProvider: 'azure_devops',
        externalId: '777',
        externalUrl: `${AZURE_PROJECT}/_workitems/edit/777`,
      });
      const posts = trackers.calls.filter((call) => call.url.includes('/_apis/wit/workitems/$Bug'));
      expect(posts).toHaveLength(2);
      expect(posts[0].headers.get('content-type')).toBe('application/json-patch+json');
      const patch = posts[1].body as { path: string; value: unknown }[];
      expect(patch.find((op) => op.path.endsWith('Severity'))).toBeUndefined();
      expect(patch).toEqual(
        expect.arrayContaining([
          { op: 'add', path: '/fields/System.Title', value: 'Discount <b>code</b> ignored' },
          { op: 'add', path: '/fields/Microsoft.VSTS.Common.Priority', value: 1 },
          {
            op: 'add',
            path: '/relations/-',
            value: {
              rel: 'System.LinkTypes.Related',
              url: `${AZURE_ORG}/_apis/wit/workItems/201`,
              attributes: { comment: 'Defect found by Quality Intelligence' },
            },
          },
        ]),
      );
      const repro = patch.find((op) => op.path.endsWith('ReproSteps'))?.value as string;
      expect(repro).toContain('<li>Apply code SAVE10</li>');
      expect(repro).toContain('#201 Checkout supports discount codes');
    });

    it('keeps synced work items when the connection is removed', async () => {
      await ctx
        .http()
        .delete(INTEGRATION_API_ROUTES.detail(azureId))
        .set(headers(ctx.tokens.tester))
        .expect(403);
      await ctx
        .http()
        .delete(INTEGRATION_API_ROUTES.detail(azureId))
        .set(headers(ctx.tokens.admin))
        .expect(204);
      const feature = await ctx
        .http()
        .get(REQUIREMENT_API_ROUTES.detail(featureId))
        .set(headers(ctx.tokens.tester))
        .expect(200);
      expect(feature.body).toMatchObject({ integrationId: null, externalId: '201' });
    });
  });
});

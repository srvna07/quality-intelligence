import { vi } from 'vitest';
import {
  PROJECT_API_ROUTES,
  REQUIREMENT_API_ROUTES,
  SKILL_API_ROUTES,
  SKILL_SLUGS,
} from '@quality-intelligence/shared/tokens';
import {
  bearer,
  closeTestContext,
  addProjectMembers,
  contextHeaders,
  createTestContext,
  type TestContext,
} from '../helpers/app';

const MISSING_ID = '00000000-0000-4000-8000-000000000000';
const AZURE_ORG = 'https://dev.azure.com/qi-test-org';

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const azureWorkItems = {
  value: [
    {
      id: 101,
      fields: {
        'System.Title': 'Shopper can pay by card',
        'System.WorkItemType': 'User Story',
        'System.Description': '<div>As a shopper<br>I pay by card</div>',
        'Microsoft.VSTS.Common.AcceptanceCriteria':
          '<ul><li>Valid card succeeds</li><li>Expired card fails</li></ul>',
        'Microsoft.VSTS.Common.Priority': 1,
        'System.Tags': 'payments; checkout',
      },
    },
    { id: 102, fields: { 'System.Title': 'Fix typo', 'System.WorkItemType': 'Bug' } },
  ],
};

describe('requirements, Azure DevOps and skills', () => {
  let ctx: TestContext;
  let projectId: string;
  let environmentId: string;
  let headers: (token: string) => Record<string, string>;

  beforeAll(async () => {
    ctx = await createTestContext();
    const project = await ctx
      .http()
      .post(PROJECT_API_ROUTES.list)
      .set(bearer(ctx.tokens.admin))
      .send({
        name: 'Shop',
        environments: [{ name: 'qa', baseUrl: 'https://qa.shop.example.com' }],
      })
      .expect(201);
    await addProjectMembers(ctx, project.body.id);
    projectId = project.body.id;
    environmentId = project.body.environments[0].id;
    headers = (token) => contextHeaders(token, projectId, environmentId);
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    await closeTestContext(ctx);
  });

  describe('requirements', () => {
    let requirementId: string;

    it('requires a valid project context', async () => {
      await ctx.http().get(REQUIREMENT_API_ROUTES.list).set(bearer(ctx.tokens.tester)).expect(400);
      await ctx
        .http()
        .get(REQUIREMENT_API_ROUTES.list)
        .set(contextHeaders(ctx.tokens.tester, projectId, MISSING_ID))
        .expect(404);
      await ctx.http().get(REQUIREMENT_API_ROUTES.list).expect(401);
    });

    it('creates, searches, reads and edits a manual requirement', async () => {
      const created = await ctx
        .http()
        .post(REQUIREMENT_API_ROUTES.list)
        .set(headers(ctx.tokens.tester))
        .send({
          title: 'Shopper can apply a coupon',
          description: 'Coupons reduce the total.',
          acceptanceCriteria: '- Valid coupon reduces total',
          priority: 'high',
          tags: ['coupons', 'coupons', 'checkout'],
        })
        .expect(201);
      requirementId = created.body.id;
      expect(created.body).toMatchObject({
        source: 'manual',
        externalId: null,
        tags: ['coupons', 'checkout'],
      });

      const found = await ctx
        .http()
        .get(`${REQUIREMENT_API_ROUTES.list}?search=coupon`)
        .set(headers(ctx.tokens.tester))
        .expect(200);
      expect(found.body).toHaveLength(1);
      await ctx
        .http()
        .get(REQUIREMENT_API_ROUTES.detail(requirementId))
        .set(headers(ctx.tokens.tester))
        .expect(200);
      const updated = await ctx
        .http()
        .patch(REQUIREMENT_API_ROUTES.detail(requirementId))
        .set(headers(ctx.tokens.tester))
        .send({ priority: 'critical' })
        .expect(200);
      expect(updated.body.priority).toBe('critical');
    });

    it('validates requirements and returns 404 for unknown ids', async () => {
      const invalid = await ctx
        .http()
        .post(REQUIREMENT_API_ROUTES.list)
        .set(headers(ctx.tokens.tester))
        .send({ title: '', description: '', acceptanceCriteria: '', priority: 'urgent', tags: [] })
        .expect(400);
      expect(invalid.body.errors.map((error: { field: string }) => error.field).sort()).toEqual([
        'priority',
        'title',
      ]);
      await ctx
        .http()
        .get(REQUIREMENT_API_ROUTES.detail(MISSING_ID))
        .set(headers(ctx.tokens.tester))
        .expect(404);
    });
  });

  describe('Azure DevOps', () => {
    it('limits the connection to admins and QA leads and Azure hosts', async () => {
      const body = { organizationUrl: AZURE_ORG, azureProject: 'Shop', pat: 'secret-pat' };
      await ctx
        .http()
        .put(REQUIREMENT_API_ROUTES.azureConnection)
        .set(headers(ctx.tokens.tester))
        .send(body)
        .expect(403);
      await ctx
        .http()
        .put(REQUIREMENT_API_ROUTES.azureConnection)
        .set(headers(ctx.tokens.qa_lead))
        .send({ ...body, organizationUrl: 'https://evil.example.com' })
        .expect(400);
      await ctx
        .http()
        .put(REQUIREMENT_API_ROUTES.azureConnection)
        .set(headers(ctx.tokens.qa_lead))
        .send({ ...body, pat: '' })
        .expect(400);
      const saved = await ctx
        .http()
        .put(REQUIREMENT_API_ROUTES.azureConnection)
        .set(headers(ctx.tokens.qa_lead))
        .send(body)
        .expect(200);
      expect(saved.body).toEqual({
        organizationUrl: AZURE_ORG,
        azureProject: 'Shop',
        hasPat: true,
      });
      const row = await ctx.prisma.integration.findFirstOrThrow({
        where: { projectId, provider: 'azure_devops' },
      });
      expect(row.secretEncrypted).not.toContain('secret-pat');
    });

    it('imports user stories by query, skips other types and updates on re-import', async () => {
      const fetchMock = vi
        .spyOn(globalThis, 'fetch')
        .mockImplementation(async (input) =>
          String(input).includes('/wiql')
            ? jsonResponse({ workItems: [{ id: 101 }, { id: 102 }] })
            : jsonResponse(azureWorkItems),
        );
      const first = await ctx
        .http()
        .post(REQUIREMENT_API_ROUTES.azureImport)
        .set(headers(ctx.tokens.tester))
        .send({ mode: 'query', wiql: 'SELECT [System.Id] FROM WorkItems' })
        .expect(200);
      expect(first.body).toMatchObject({ created: 1, updated: 0, skipped: 1 });
      expect(first.body.requirements[0]).toMatchObject({
        title: 'Shopper can pay by card',
        priority: 'critical',
        tags: ['payments', 'checkout'],
        source: 'azure_devops',
        externalId: '101',
        description: 'As a shopper\nI pay by card',
        acceptanceCriteria: '- Valid card succeeds\n- Expired card fails',
      });
      const authorization = new Headers(fetchMock.mock.calls[0][1]?.headers).get('authorization');
      expect(authorization).toBe(`Basic ${Buffer.from(':secret-pat').toString('base64')}`);

      const second = await ctx
        .http()
        .post(REQUIREMENT_API_ROUTES.azureImport)
        .set(headers(ctx.tokens.tester))
        .send({ mode: 'ids', ids: [101] })
        .expect(200);
      expect(second.body).toMatchObject({ created: 0, updated: 1 });
      fetchMock.mockRestore();
    });

    it('reports Azure rejections as 502 and validates import input', async () => {
      const fetchMock = vi
        .spyOn(globalThis, 'fetch')
        .mockResolvedValue(jsonResponse({ message: 'nope' }, 401));
      await ctx
        .http()
        .post(REQUIREMENT_API_ROUTES.azureImport)
        .set(headers(ctx.tokens.tester))
        .send({ mode: 'ids', ids: [1] })
        .expect(502);
      fetchMock.mockRestore();
      await ctx
        .http()
        .post(REQUIREMENT_API_ROUTES.azureImport)
        .set(headers(ctx.tokens.tester))
        .send({ mode: 'ids', ids: [] })
        .expect(400);
    });
  });

  describe('skills', () => {
    let skillId: string;

    it('lists seeded skills with their active version', async () => {
      const list = await ctx
        .http()
        .get(SKILL_API_ROUTES.list)
        .set(bearer(ctx.tokens.tester))
        .expect(200);
      // Every workflow skill and standard, plus the knowledge library.
      const slugs = list.body.map((skill: { slug: string }) => skill.slug);
      expect(slugs).toEqual(expect.arrayContaining(Object.values(SKILL_SLUGS)));
      expect(list.body.length).toBeGreaterThan(Object.keys(SKILL_SLUGS).length + 50);
      skillId = list.body.find(
        (skill: { slug: string }) => skill.slug === SKILL_SLUGS.testHealing,
      ).id;
      expect(list.body.every((skill: { activeVersion: number }) => skill.activeVersion === 1)).toBe(
        true,
      );
    });

    it('versions every edit, rolls back and toggles activation', async () => {
      const original = await ctx
        .http()
        .get(SKILL_API_ROUTES.detail(skillId))
        .set(bearer(ctx.tokens.tester))
        .expect(200);
      // Admins change platform skills directly; other edits wait for review (see skills-engine).
      const edited = await ctx
        .http()
        .post(SKILL_API_ROUTES.versions(skillId))
        .set(bearer(ctx.tokens.admin))
        .send({ content: `${original.body.content}\n\nExtra rule.`, changeNote: 'tighten rules' })
        .expect(201);
      expect(edited.body).toMatchObject({ activeVersion: 2, latestVersion: 2 });

      const versions = await ctx
        .http()
        .get(SKILL_API_ROUTES.versions(skillId))
        .set(bearer(ctx.tokens.tester))
        .expect(200);
      expect(versions.body.map((version: { version: number }) => version.version)).toEqual([2, 1]);

      const rolledBack = await ctx
        .http()
        .post(SKILL_API_ROUTES.rollback(skillId))
        .set(bearer(ctx.tokens.admin))
        .send({ versionId: versions.body[1].id })
        .expect(200);
      expect(rolledBack.body).toMatchObject({
        activeVersion: 1,
        latestVersion: 2,
        content: original.body.content,
      });

      // Platform skills are shared by every organisation: only platform admins switch them.
      await ctx
        .http()
        .post(SKILL_API_ROUTES.deactivate(skillId))
        .set(bearer(ctx.tokens.qa_lead))
        .expect(403);
      await ctx
        .http()
        .post(SKILL_API_ROUTES.deactivate(skillId))
        .set(bearer(ctx.tokens.admin))
        .expect(200);
      await ctx
        .http()
        .post(SKILL_API_ROUTES.activate(skillId))
        .set(bearer(ctx.tokens.qa_lead))
        .expect(403);
      await ctx
        .http()
        .post(SKILL_API_ROUTES.activate(skillId))
        .set(bearer(ctx.tokens.admin))
        .expect(200);
    });

    it('rejects invalid documents, unknown versions, testers and unknown skills', async () => {
      await ctx
        .http()
        .post(SKILL_API_ROUTES.versions(skillId))
        .set(bearer(ctx.tokens.qa_lead))
        .send({ content: 'no frontmatter' })
        .expect(400);
      await ctx
        .http()
        .post(SKILL_API_ROUTES.versions(skillId))
        .set(bearer(ctx.tokens.qa_lead))
        .send({ content: '---\nname: X\ndescription: Y\noutputSchema: unknown\n---\nbody' })
        .expect(400);
      await ctx
        .http()
        .post(SKILL_API_ROUTES.rollback(skillId))
        .set(bearer(ctx.tokens.qa_lead))
        .send({ versionId: MISSING_ID })
        .expect(404);
      await ctx
        .http()
        .post(SKILL_API_ROUTES.deactivate(skillId))
        .set(bearer(ctx.tokens.tester))
        .expect(403);
      await ctx
        .http()
        .get(SKILL_API_ROUTES.detail(MISSING_ID))
        .set(bearer(ctx.tokens.tester))
        .expect(404);
      await ctx
        .http()
        .delete(SKILL_API_ROUTES.detail(skillId))
        .set(bearer(ctx.tokens.admin))
        .expect(404);
    });
  });
});

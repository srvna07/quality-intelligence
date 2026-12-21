import {
  API_ROUTES,
  AUDIT_API_ROUTES,
  HEALTH_PATH,
  HEALTH_READY_PATH,
  PROJECT_API_ROUTES,
  REFRESH_COOKIE_NAME,
} from '@quality-intelligence/shared/tokens';
import {
  addProjectMembers,
  bearer,
  closeTestContext,
  createTestContext,
  type TestContext,
} from '../helpers/app';
import { TEST_PASSWORD, TEST_USERS } from '../helpers/database';

const MISSING_ID = '00000000-0000-4000-8000-000000000000';

const projectBody = {
  name: 'Checkout',
  domain: 'https://Shop.Example.com/',
  description: 'Checkout flows',
  environments: [
    {
      name: 'qa',
      baseUrl: 'https://qa.shop.example.com/',
      testUsername: 'qa',
      testPassword: 'pw-123',
    },
    { name: 'prod', baseUrl: 'https://shop.example.com' },
  ],
};

describe('auth, projects, health and audit', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestContext();
  });

  afterAll(async () => {
    await closeTestContext(ctx);
  });

  describe('auth', () => {
    it('logs in, returns the profile with the role and rotates the refresh cookie', async () => {
      const login = await ctx
        .http()
        .post(API_ROUTES.auth.login)
        .send({ email: TEST_USERS.qa_lead, password: TEST_PASSWORD })
        .expect(200);
      const cookie = login.headers['set-cookie'][0];
      expect(cookie).toContain(`${REFRESH_COOKIE_NAME}=`);
      expect(cookie).toContain('HttpOnly');

      const me = await ctx
        .http()
        .get(API_ROUTES.auth.me)
        .set(bearer(login.body.accessToken))
        .expect(200);
      expect(me.body).toMatchObject({
        email: TEST_USERS.qa_lead,
        orgRole: { key: 'lead', name: 'Lead' },
        isPlatformAdmin: false,
      });
      expect(me.body.permissions).toEqual(expect.arrayContaining(['projects:create']));
      expect(me.body.permissions).not.toContain('employees:invite');
      expect(me.body.passwordHash).toBeUndefined();

      const refreshed = await ctx
        .http()
        .post(API_ROUTES.auth.refresh)
        .set('Cookie', cookie)
        .expect(200);
      expect(refreshed.body.accessToken).toEqual(expect.any(String));
      await ctx
        .http()
        .post(API_ROUTES.auth.logout)
        .set('Cookie', refreshed.headers['set-cookie'][0])
        .expect(204);
    });

    it('rejects bad input, wrong passwords and missing tokens', async () => {
      const invalid = await ctx
        .http()
        .post(API_ROUTES.auth.login)
        .send({ email: 'nope', password: '' })
        .expect(400);
      expect(invalid.body.errors.map((error: { field: string }) => error.field)).toEqual([
        'email',
        'password',
      ]);
      await ctx
        .http()
        .post(API_ROUTES.auth.login)
        .send({ email: TEST_USERS.admin, password: 'wrong-password' })
        .expect(401);
      await ctx.http().get(API_ROUTES.auth.me).expect(401);
      await ctx.http().get(API_ROUTES.auth.me).set(bearer('not-a-jwt')).expect(401);
      await ctx.http().post(API_ROUTES.auth.refresh).expect(401);
    });
  });

  describe('projects and environments', () => {
    let projectId: string;
    let environmentId: string;

    it('creates a project with environments, normalising domain and URLs', async () => {
      const response = await ctx
        .http()
        .post(PROJECT_API_ROUTES.list)
        .set(bearer(ctx.tokens.qa_lead))
        .send(projectBody)
        .expect(201);
      projectId = response.body.id;
      environmentId = response.body.environments[0].id;
      expect(response.body).toMatchObject({
        name: 'Checkout',
        slug: 'checkout',
        domain: 'shop.example.com',
      });
      expect(response.body.environments[0]).toMatchObject({
        name: 'qa',
        baseUrl: 'https://qa.shop.example.com',
        testUsername: 'qa',
        hasTestPassword: true,
      });
      expect(JSON.stringify(response.body)).not.toContain('pw-123');
    });

    it('stores the test password encrypted', async () => {
      const row = await ctx.prisma.environment.findUniqueOrThrow({ where: { id: environmentId } });
      expect(row.testPasswordEncrypted).toMatch(/^v1:/);
      expect(row.testPasswordEncrypted).not.toContain('pw-123');
    });

    it('gives a duplicate name a unique slug', async () => {
      const response = await ctx
        .http()
        .post(PROJECT_API_ROUTES.list)
        .set(bearer(ctx.tokens.admin))
        .send(projectBody)
        .expect(201);
      expect(response.body.slug).toBe('checkout-2');
      await ctx
        .http()
        .delete(PROJECT_API_ROUTES.detail(response.body.id))
        .set(bearer(ctx.tokens.admin))
        .expect(204);
    });

    it('validates input', async () => {
      const response = await ctx
        .http()
        .post(PROJECT_API_ROUTES.list)
        .set(bearer(ctx.tokens.admin))
        .send({ name: '', domain: 'not a domain', environments: [] })
        .expect(400);
      expect(response.body.errors.map((error: { field: string }) => error.field).sort()).toEqual([
        'domain',
        'environments',
        'name',
      ]);
    });

    it('lists, reads and updates', async () => {
      // A tester sees a project only after a lead or admin adds them to it.
      const before = await ctx
        .http()
        .get(PROJECT_API_ROUTES.list)
        .set(bearer(ctx.tokens.tester))
        .expect(200);
      expect(before.body.map((project: { id: string }) => project.id)).not.toContain(projectId);
      const tester = await ctx.prisma.user.findUniqueOrThrow({
        where: { email: 'tester@qi.test' },
      });
      const roles = await ctx
        .http()
        .get(PROJECT_API_ROUTES.roles(projectId))
        .set(bearer(ctx.tokens.qa_lead))
        .expect(200);
      const engineer = roles.body.find((role: { key: string }) => role.key === 'qa-engineer');
      await ctx
        .http()
        .post(PROJECT_API_ROUTES.members(projectId))
        .set(bearer(ctx.tokens.qa_lead))
        .send({ userIds: [tester.id], roleId: engineer.id })
        .expect(201);
      const list = await ctx
        .http()
        .get(PROJECT_API_ROUTES.list)
        .set(bearer(ctx.tokens.tester))
        .expect(200);
      expect(list.body.map((project: { id: string }) => project.id)).toContain(projectId);
      await ctx
        .http()
        .get(PROJECT_API_ROUTES.detail(projectId))
        .set(bearer(ctx.tokens.tester))
        .expect(200);
      const updated = await ctx
        .http()
        .patch(PROJECT_API_ROUTES.detail(projectId))
        .set(bearer(ctx.tokens.qa_lead))
        .send({ description: 'Updated' })
        .expect(200);
      expect(updated.body.description).toBe('Updated');
    });

    it('manages environments and rejects duplicates', async () => {
      const created = await ctx
        .http()
        .post(PROJECT_API_ROUTES.environments(projectId))
        .set(bearer(ctx.tokens.qa_lead))
        .send({ name: 'dev', baseUrl: 'https://dev.shop.example.com' })
        .expect(201);
      await ctx
        .http()
        .post(PROJECT_API_ROUTES.environments(projectId))
        .set(bearer(ctx.tokens.qa_lead))
        .send({ name: 'dev', baseUrl: 'https://dev.shop.example.com' })
        .expect(409);
      const cleared = await ctx
        .http()
        .patch(PROJECT_API_ROUTES.environment(projectId, environmentId))
        .set(bearer(ctx.tokens.qa_lead))
        .send({ clearTestPassword: true })
        .expect(200);
      expect(cleared.body.hasTestPassword).toBe(false);
      await ctx
        .http()
        .delete(PROJECT_API_ROUTES.environment(projectId, created.body.id))
        .set(bearer(ctx.tokens.admin))
        .expect(204);
    });

    it('enforces roles', async () => {
      await ctx
        .http()
        .post(PROJECT_API_ROUTES.list)
        .set(bearer(ctx.tokens.tester))
        .send(projectBody)
        .expect(403);
      await ctx
        .http()
        .patch(PROJECT_API_ROUTES.detail(projectId))
        .set(bearer(ctx.tokens.tester))
        .send({ name: 'x' })
        .expect(403);
      // A QA lead cannot delete a project; its Project Administrator (the creator) can.
      const other = await ctx
        .http()
        .post(PROJECT_API_ROUTES.list)
        .set(bearer(ctx.tokens.admin))
        .send({ ...projectBody, name: 'Owned by admin' })
        .expect(201);
      await addProjectMembers(ctx, other.body.id);
      await ctx
        .http()
        .delete(PROJECT_API_ROUTES.detail(other.body.id))
        .set(bearer(ctx.tokens.qa_lead))
        .expect(403);
      await ctx
        .http()
        .delete(PROJECT_API_ROUTES.detail(other.body.id))
        .set(bearer(ctx.tokens.admin))
        .expect(204);
    });

    it('returns 401 without a token and 404 for unknown ids', async () => {
      await ctx.http().get(PROJECT_API_ROUTES.list).expect(401);
      await ctx
        .http()
        .get(PROJECT_API_ROUTES.detail(MISSING_ID))
        .set(bearer(ctx.tokens.admin))
        .expect(404);
      await ctx
        .http()
        .get(PROJECT_API_ROUTES.detail('not-a-uuid'))
        .set(bearer(ctx.tokens.admin))
        .expect(400);
      await ctx
        .http()
        .patch(PROJECT_API_ROUTES.environment(projectId, MISSING_ID))
        .set(bearer(ctx.tokens.admin))
        .send({ baseUrl: 'https://x.example.com' })
        .expect(404);
    });
  });

  describe('health and audit', () => {
    it('reports liveness and readiness outside the API prefix', async () => {
      await ctx.http().get(`/${HEALTH_PATH}`).expect(200, { status: 'ok' });
      const ready = await ctx.http().get(`/${HEALTH_PATH}/${HEALTH_READY_PATH}`).expect(200);
      expect(ready.body.checks).toEqual({ database: 'ok', runner: 'ok', browsers: 'ok' });
    });

    it('echoes or creates a request id', async () => {
      const echoed = await ctx
        .http()
        .get(`/${HEALTH_PATH}`)
        .set('x-request-id', 'trace-12345678')
        .expect(200);
      expect(echoed.headers['x-request-id']).toBe('trace-12345678');
      const created = await ctx.http().get(`/${HEALTH_PATH}`).expect(200);
      expect(created.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    });

    it('records create and edit actions for admins only', async () => {
      const page = await ctx
        .http()
        .get(AUDIT_API_ROUTES.list)
        .set(bearer(ctx.tokens.admin))
        .expect(200);
      const actions = page.body.items.map((item: { action: string }) => item.action);
      expect(actions).toContain('ProjectsController.create');
      expect(actions).toContain('ProjectsController.update');
      // Sign-ins are recorded by the auth service (outcome only, never the request body).
      expect(actions).toContain('AuthController.login');
      expect(JSON.stringify(page.body)).not.toContain(TEST_PASSWORD);
      expect(page.body.items[0].userEmail).toEqual(expect.any(String));
      await ctx.http().get(AUDIT_API_ROUTES.list).set(bearer(ctx.tokens.qa_lead)).expect(403);
      await ctx.http().get(AUDIT_API_ROUTES.list).expect(401);
    });
  });
});

import AxeBuilder from '@axe-core/playwright';
import { expect, test as base, type APIRequestContext, type Page } from '@playwright/test';
import {
  AI_JOB_API_ROUTES,
  AI_JOB_POLL_INTERVAL_MS,
  API_ROUTES,
  LOGIN_ROUTE,
  NAV_LABELS,
  type NavItemKey,
  PROJECT_API_ROUTES,
  SELECT_PROJECT_ROUTE,
  TEST_DESIGN_API_ROUTES,
  TEST_SCRIPT_API_ROUTES,
  REQUIREMENT_API_ROUTES,
  PROJECT_CONTEXT_HEADERS,
} from '@quality-intelligence/shared/tokens';
import type {
  AiJob,
  Project,
  ProjectCandidate,
  Role,
  Requirement,
  TestCase,
  TestScenario,
  TestScriptDetail,
} from '@quality-intelligence/shared/types';
import { messages } from '../../web/src/config/messages';
import { TEST_PASSWORD, TEST_PROJECT_ROLES, TEST_USERS } from '../../api/test/helpers/test-users';
import { E2E_API_URL, E2E_WEB_URL } from './env';

export type TestRole = keyof typeof TEST_USERS;

const COLD_START_TIMEOUT_MS = 60_000;
const BLOCKING_IMPACTS = new Set(['serious', 'critical']);
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

export async function signIn(page: Page, role: TestRole = 'admin') {
  await page.goto(LOGIN_ROUTE);
  await page
    .getByRole('button', { name: messages.login.submit })
    .waitFor({ timeout: COLD_START_TIMEOUT_MS });
  await page.getByLabel(messages.login.emailLabel).fill(TEST_USERS[role]);
  await page.getByLabel(messages.login.passwordLabel, { exact: true }).fill(TEST_PASSWORD);
  await page.getByRole('button', { name: messages.login.submit }).click();
  await expect(page.getByRole('heading', { name: messages.projects.title })).toBeVisible({
    timeout: COLD_START_TIMEOUT_MS,
  });
}

export async function expectNoA11yViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  const blocking = results.violations
    .filter((violation) => BLOCKING_IMPACTS.has(violation.impact ?? ''))
    .flatMap((violation) =>
      violation.nodes.map(
        (node) => `${violation.id} ${node.target.join(' ')} ${node.failureSummary ?? ''}`,
      ),
    );
  expect(blocking).toEqual([]);
}

export class ApiSeeder {
  private token = '';

  constructor(private readonly request: APIRequestContext) {}

  async login(role: TestRole = 'admin') {
    const response = await this.request.post(`${E2E_API_URL}${API_ROUTES.auth.login}`, {
      data: { email: TEST_USERS[role], password: TEST_PASSWORD },
    });
    expect(response.ok()).toBeTruthy();
    this.token = (await response.json()).accessToken;
  }

  /** Creates a project; the QA lead and tester join it with their usual project roles. */
  async createProject(name: string, members: TestRole[] = ['qa_lead', 'tester']): Promise<Project> {
    const response = await this.request.post(`${E2E_API_URL}${PROJECT_API_ROUTES.list}`, {
      headers: { Authorization: `Bearer ${this.token}` },
      data: {
        name,
        domain: 'qi-e2e.test',
        environments: [{ name: 'dev', baseUrl: E2E_WEB_URL }],
      },
    });
    expect(response.ok()).toBeTruthy();
    const project: Project = await response.json();
    for (const member of members) await this.addMember(project, member);
    return project;
  }

  async addMember(project: Project, member: TestRole) {
    const headers = { Authorization: `Bearer ${this.token}` };
    const roles: Role[] = await (
      await this.request.get(`${E2E_API_URL}${PROJECT_API_ROUTES.roles(project.id)}`, { headers })
    ).json();
    const candidates: ProjectCandidate[] = await (
      await this.request.get(`${E2E_API_URL}${PROJECT_API_ROUTES.memberCandidates(project.id)}`, {
        headers,
        params: { search: TEST_USERS[member] },
      })
    ).json();
    const role = roles.find((entry) => entry.key === TEST_PROJECT_ROLES[member]);
    const candidate = candidates.find((entry) => entry.email === TEST_USERS[member]);
    expect(role && candidate, `${member} can join ${project.name}`).toBeTruthy();
    const response = await this.request.post(
      `${E2E_API_URL}${PROJECT_API_ROUTES.members(project.id)}`,
      { headers, data: { userIds: [candidate!.userId], roleId: role!.id } },
    );
    expect(response.ok(), await response.text()).toBeTruthy();
  }

  private contextHeaders(project: Project) {
    return {
      Authorization: `Bearer ${this.token}`,
      [PROJECT_CONTEXT_HEADERS.project]: project.id,
      [PROJECT_CONTEXT_HEADERS.environment]: project.environments[0].id,
    };
  }

  private async post<T>(project: Project, path: string, data: object): Promise<T> {
    const response = await this.request.post(`${E2E_API_URL}${path}`, {
      headers: this.contextHeaders(project),
      data,
    });
    expect(response.ok(), await response.text()).toBeTruthy();
    return response.json();
  }

  private async runJob<T>(project: Project, path: string, data: object): Promise<T> {
    let job = await this.post<AiJob>(project, path, data);
    while (job.status === 'running') {
      await new Promise((resolve) => setTimeout(resolve, AI_JOB_POLL_INTERVAL_MS));
      const response = await this.request.get(`${E2E_API_URL}${AI_JOB_API_ROUTES.detail(job.id)}`, {
        headers: this.contextHeaders(project),
      });
      job = await response.json();
    }
    expect(job.status, JSON.stringify(job.error)).toBe('succeeded');
    return job.result as T;
  }

  async createScript(project: Project, requirement: Requirement): Promise<TestScriptDetail> {
    const [scenario] = await this.runJob<TestScenario[]>(
      project,
      TEST_DESIGN_API_ROUTES.generateScenarios(requirement.id),
      {},
    );
    await this.post(project, TEST_DESIGN_API_ROUTES.scenarioStatus(scenario.id), {
      status: 'approved',
    });
    const [testCase] = await this.runJob<TestCase[]>(
      project,
      TEST_DESIGN_API_ROUTES.generateTestCases(scenario.id),
      {},
    );
    await this.post(project, TEST_DESIGN_API_ROUTES.testCaseStatus(testCase.id), {
      status: 'approved',
    });
    return this.runJob(project, TEST_SCRIPT_API_ROUTES.generate, { testCaseId: testCase.id });
  }

  async createRequirement(project: Project, title: string): Promise<Requirement> {
    const response = await this.request.post(`${E2E_API_URL}${REQUIREMENT_API_ROUTES.list}`, {
      headers: this.contextHeaders(project),
      data: {
        title,
        description: 'Shoppers add items to a todo list from the home page.',
        acceptanceCriteria: 'Given the list page when I add an item then it appears in the list',
        priority: 'high',
        tags: ['e2e'],
      },
    });
    expect(response.ok()).toBeTruthy();
    return response.json();
  }
}

export async function openProject(page: Page, project: Project) {
  await page.goto(SELECT_PROJECT_ROUTE);
  await page
    .getByRole('article', { name: project.name })
    .getByRole('button', { name: new RegExp(project.environments[0].baseUrl) })
    .click();
}

export async function navigateTo(page: Page, key: NavItemKey) {
  await page
    .getByRole('navigation', { name: messages.layout.navigationLabel })
    .getByRole('link', { name: NAV_LABELS[key], exact: true })
    .click();
}

export const test = base.extend<{ seeder: ApiSeeder }>({
  seeder: async ({ request }, use) => {
    const seeder = new ApiSeeder(request);
    await seeder.login();
    await use(seeder);
  },
});

export { expect, messages };

export const uniqueName = (prefix: string) => `${prefix} ${Date.now().toString(36)}`;

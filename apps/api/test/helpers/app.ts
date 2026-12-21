import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { PrismaClient } from '@prisma/client';
import request, { type Response } from 'supertest';
import {
  AI_JOB_API_ROUTES,
  API_ROUTES,
  PROJECT_CONTEXT_HEADERS,
} from '@quality-intelligence/shared/tokens';
import type { AiJob } from '@quality-intelligence/shared/types';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import { LlmService } from '../../src/ai/llm.service';
import { BrowserSessionFactory } from '../../src/scripts/script-planner.service';
import { resetTestDatabase, TEST_PASSWORD, TEST_USERS } from './database';
import { FakeBrowserSessionFactory, FakeLlmService } from './fake-ai';
import { TEST_PROJECT_ROLES, type TestRole } from './test-users';

export interface TestContext {
  app: NestExpressApplication;
  prisma: PrismaClient;
  llm: FakeLlmService;
  http: () => ReturnType<typeof request>;
  tokens: Record<TestRole, string>;
}

export async function createFakeAiApp(logger = false) {
  const llm = new FakeLlmService();
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(LlmService)
    .useValue(llm)
    .overrideProvider(BrowserSessionFactory)
    .useValue(new FakeBrowserSessionFactory())
    .compile();
  const app = configureApp(
    moduleRef.createNestApplication<NestExpressApplication>(logger ? {} : { logger: false }),
  );
  return { app, llm };
}

export async function createTestContext(): Promise<TestContext> {
  const prisma = new PrismaClient();
  await resetTestDatabase(prisma);
  const { app, llm } = await createFakeAiApp();
  await app.init();
  const http = () => request(app.getHttpServer());

  const tokens = {} as Record<TestRole, string>;
  for (const [role, email] of Object.entries(TEST_USERS) as [TestRole, string][]) {
    const response = await http()
      .post(API_ROUTES.auth.login)
      .send({ email, password: TEST_PASSWORD });
    tokens[role] = response.body.accessToken;
  }
  return { app, prisma, llm, http, tokens };
}

export async function closeTestContext(context: TestContext): Promise<void> {
  await context.app.close();
  await context.prisma.$disconnect();
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

export const contextHeaders = (token: string, projectId: string, environmentId: string) => ({
  ...bearer(token),
  [PROJECT_CONTEXT_HEADERS.project]: projectId,
  [PROJECT_CONTEXT_HEADERS.environment]: environmentId,
});

const JOB_POLL_MS = 100;

export interface SettledJob {
  body: Response['body'];
  job: AiJob;
}

export async function settleJob(
  context: TestContext,
  headers: Record<string, string>,
  response: { body: AiJob },
): Promise<SettledJob> {
  let job = response.body;
  while (job.status === 'running') {
    await new Promise((resolve) => setTimeout(resolve, JOB_POLL_MS));
    job = (await context.http().get(AI_JOB_API_ROUTES.detail(job.id)).set(headers).expect(200))
      .body;
  }
  return { body: job.result, job };
}

/**
 * Adds every seeded test user to a project, as an administrator would in the app: the admin as
 * Project Administrator, the lead as QA Lead and the tester as QA Engineer.
 */
export async function addProjectMembers(context: TestContext, projectId: string): Promise<void> {
  const project = await context.prisma.project.findUniqueOrThrow({
    where: { id: projectId },
    select: { organizationId: true },
  });
  for (const [role, email] of Object.entries(TEST_USERS) as [TestRole, string][]) {
    const user = await context.prisma.user.findUniqueOrThrow({
      where: { email },
      select: { id: true },
    });
    const projectRole = await context.prisma.role.findUniqueOrThrow({
      where: {
        organizationId_scope_key: {
          organizationId: project.organizationId,
          scope: 'project',
          key: TEST_PROJECT_ROLES[role],
        },
      },
      select: { id: true },
    });
    await context.prisma.projectMember.upsert({
      where: { projectId_userId: { projectId, userId: user.id } },
      create: { projectId, userId: user.id, roleId: projectRole.id },
      update: {},
    });
  }
}

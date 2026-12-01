import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { PrismaClient, type UserRole } from '@prisma/client';
import request, { type Response } from 'supertest';
import {
  AI_JOB_API_ROUTES,
  API_ROUTES,
  PROJECT_CONTEXT_HEADERS,
} from '@quality-intelligence/shared/tokens';
import type { AiJob } from '@quality-intelligence/shared/types';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import { GeminiService } from '../../src/ai/gemini.service';
import { BrowserSessionFactory } from '../../src/scripts/script-planner.service';
import { resetTestDatabase, TEST_PASSWORD, TEST_USERS } from './database';
import { FakeBrowserSessionFactory, FakeGeminiService } from './fake-ai';

export interface TestContext {
  app: NestExpressApplication;
  prisma: PrismaClient;
  gemini: FakeGeminiService;
  http: () => ReturnType<typeof request>;
  tokens: Record<UserRole, string>;
}

export async function createFakeAiApp(logger = false) {
  const gemini = new FakeGeminiService();
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(GeminiService)
    .useValue(gemini)
    .overrideProvider(BrowserSessionFactory)
    .useValue(new FakeBrowserSessionFactory())
    .compile();
  const app = configureApp(
    moduleRef.createNestApplication<NestExpressApplication>(logger ? {} : { logger: false }),
  );
  return { app, gemini };
}

export async function createTestContext(): Promise<TestContext> {
  const prisma = new PrismaClient();
  await resetTestDatabase(prisma);
  const { app, gemini } = await createFakeAiApp();
  await app.init();
  const http = () => request(app.getHttpServer());

  const tokens = {} as Record<UserRole, string>;
  for (const [role, email] of Object.entries(TEST_USERS) as [UserRole, string][]) {
    const response = await http()
      .post(API_ROUTES.auth.login)
      .send({ email, password: TEST_PASSWORD });
    tokens[role] = response.body.accessToken;
  }
  return { app, prisma, gemini, http, tokens };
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

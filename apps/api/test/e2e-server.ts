import './setup-env';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { LISTEN_HOST } from '../src/common/constants';
import { createFakeAiApp } from './helpers/app';
import { resetTestDatabase } from './helpers/database';

const serverEnv = z
  .object({
    E2E_API_PORT: z.coerce.number().int().positive(),
    E2E_WEB_ORIGIN: z.string().url(),
  })
  .parse(process.env);

async function start() {
  process.env.PORT = String(serverEnv.E2E_API_PORT);
  process.env.CORS_ORIGIN = serverEnv.E2E_WEB_ORIGIN;
  const prisma = new PrismaClient();
  await resetTestDatabase(prisma);
  await prisma.$disconnect();
  const { app } = await createFakeAiApp(true);
  await app.listen(serverEnv.E2E_API_PORT, LISTEN_HOST);
}

void start();

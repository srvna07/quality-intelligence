import { PrismaClient } from '@prisma/client';
import { readSeedEnv, seedSkills, seedUser } from './seed-runner';

const prisma = new PrismaClient();

async function main() {
  const env = readSeedEnv();
  await seedUser(prisma, env);
  await seedSkills(prisma, env.SKILLS_DIR);
}

main()
  .catch((error) => {
    console.error('Error seeding database:', error instanceof Error ? error.message : error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

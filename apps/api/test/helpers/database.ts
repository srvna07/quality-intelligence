import type { PrismaClient, UserRole } from '@prisma/client';
import { seedSkills, seedUser } from '../../prisma/seed-runner';
import { TEST_PASSWORD, TEST_USERS } from './test-users';

export { TEST_PASSWORD, TEST_USERS };

const TEST_DATABASE_SUFFIX = '_test';

export async function resetTestDatabase(prisma: PrismaClient): Promise<void> {
  const url = new URL(process.env.DATABASE_URL ?? '');
  if (!url.pathname.endsWith(TEST_DATABASE_SUFFIX)) {
    throw new Error('Refusing to reset a database whose name does not end in _test');
  }
  await prisma.testScript.updateMany({ data: { currentVersionId: null } });
  await prisma.skill.updateMany({ data: { activeVersionId: null } });
  await prisma.healingProposal.deleteMany();
  await prisma.testRun.deleteMany();
  await prisma.testScriptVersion.deleteMany();
  await prisma.testScript.deleteMany();
  await prisma.testCase.deleteMany();
  await prisma.testScenario.deleteMany();
  await prisma.requirementAnalysis.deleteMany();
  await prisma.requirement.deleteMany();
  await prisma.azureDevOpsConnection.deleteMany();
  await prisma.environment.deleteMany();
  await prisma.project.deleteMany();
  await prisma.skillVersion.deleteMany();
  await prisma.skill.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.user.deleteMany();

  for (const [role, email] of Object.entries(TEST_USERS) as [UserRole, string][]) {
    await seedUser(
      prisma,
      {
        SEED_USER_EMAIL: email,
        SEED_USER_PASSWORD: TEST_PASSWORD,
        SEED_USER_FIRST_NAME: role,
        SEED_USER_LAST_NAME: 'User',
      },
      role,
    );
  }
  await seedSkills(prisma, process.env.SKILLS_DIR ?? '');
}

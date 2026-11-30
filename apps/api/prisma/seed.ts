import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { z } from 'zod';
import { emailSchema, passwordSchema, personNameSchema } from '@quality-intelligence/shared/types';
import { BCRYPT_SALT_ROUNDS } from '../src/common/constants';

const prisma = new PrismaClient();

const seedUserSchema = z.object({
  SEED_USER_EMAIL: emailSchema,
  SEED_USER_PASSWORD: passwordSchema,
  SEED_USER_FIRST_NAME: personNameSchema,
  SEED_USER_LAST_NAME: personNameSchema,
});

async function main() {
  const result = seedUserSchema.safeParse(process.env);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid seed user configuration: ${issues}`);
  }
  const { SEED_USER_EMAIL, SEED_USER_PASSWORD, SEED_USER_FIRST_NAME, SEED_USER_LAST_NAME } =
    result.data;

  const existing = await prisma.user.findUnique({
    where: { email: SEED_USER_EMAIL },
    select: { id: true },
  });
  if (existing) {
    console.log('Seed user already exists, skipping');
    return;
  }

  await prisma.user.create({
    data: {
      email: SEED_USER_EMAIL,
      passwordHash: await bcrypt.hash(SEED_USER_PASSWORD, BCRYPT_SALT_ROUNDS),
      firstName: SEED_USER_FIRST_NAME,
      lastName: SEED_USER_LAST_NAME,
    },
  });
  console.log('Seed user created');
}

main()
  .catch((error) => {
    console.error('Error seeding database:', error instanceof Error ? error.message : error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

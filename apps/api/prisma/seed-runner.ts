import { readFile } from 'fs/promises';
import { join, resolve } from 'path';
import type { PrismaClient, SkillKind, UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { z } from 'zod';
import {
  QA_STANDARDS_FILE_NAME,
  SHARED_SKILLS_FOLDER,
  SKILL_FILE_NAME,
  SKILL_SLUGS,
} from '@quality-intelligence/shared/tokens';
import { emailSchema, passwordSchema, personNameSchema } from '@quality-intelligence/shared/types';
import { BCRYPT_SALT_ROUNDS } from '../src/common/constants';
import { parseSkillDocument } from '../src/skills/skill-document';

const SEED_USER_ROLE: UserRole = 'admin';

const seedEnvSchema = z.object({
  SEED_USER_EMAIL: emailSchema,
  SEED_USER_PASSWORD: passwordSchema,
  SEED_USER_FIRST_NAME: personNameSchema,
  SEED_USER_LAST_NAME: personNameSchema,
  SKILLS_DIR: z.string().trim().min(1),
});

export type SeedEnv = z.infer<typeof seedEnvSchema>;

interface SkillSource {
  slug: string;
  kind: SkillKind;
  path: string;
}

const skillSources = (skillsDir: string): SkillSource[] => [
  ...Object.values(SKILL_SLUGS)
    .filter((slug) => slug !== SKILL_SLUGS.qaStandards)
    .map((slug) => ({
      slug,
      kind: 'skill' as const,
      path: join(skillsDir, slug, SKILL_FILE_NAME),
    })),
  {
    slug: SKILL_SLUGS.qaStandards,
    kind: 'standard',
    path: join(skillsDir, SHARED_SKILLS_FOLDER, QA_STANDARDS_FILE_NAME),
  },
];

export function readSeedEnv(): SeedEnv {
  const result = seedEnvSchema.safeParse(process.env);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid seed configuration: ${issues}`);
  }
  return result.data;
}

export async function seedUser(
  prisma: PrismaClient,
  user: Pick<
    SeedEnv,
    'SEED_USER_EMAIL' | 'SEED_USER_PASSWORD' | 'SEED_USER_FIRST_NAME' | 'SEED_USER_LAST_NAME'
  >,
  role: UserRole = SEED_USER_ROLE,
) {
  const existing = await prisma.user.findUnique({
    where: { email: user.SEED_USER_EMAIL },
    select: { id: true },
  });
  if (existing) {
    console.log('Seed user already exists, skipping');
    return;
  }
  await prisma.user.create({
    data: {
      email: user.SEED_USER_EMAIL,
      passwordHash: await bcrypt.hash(user.SEED_USER_PASSWORD, BCRYPT_SALT_ROUNDS),
      firstName: user.SEED_USER_FIRST_NAME,
      lastName: user.SEED_USER_LAST_NAME,
      role,
    },
  });
  console.log('Seed user created');
}

async function seedSkill(prisma: PrismaClient, source: SkillSource) {
  const existing = await prisma.skill.findUnique({
    where: { slug: source.slug },
    select: { id: true },
  });
  if (existing) {
    console.log(`Skill ${source.slug} already exists, skipping`);
    return;
  }
  const content = (await readFile(source.path, 'utf8')).trim();
  const { frontmatter } = parseSkillDocument(content);
  await prisma.$transaction(async (tx) => {
    const skill = await tx.skill.create({
      data: {
        slug: source.slug,
        kind: source.kind,
        name: frontmatter.name,
        description: frontmatter.description,
      },
    });
    const version = await tx.skillVersion.create({
      data: {
        skillId: skill.id,
        version: 1,
        content,
        outputSchema: frontmatter.outputSchema ?? null,
        changeNote: 'Seeded from the skills folder',
      },
    });
    await tx.skill.update({ where: { id: skill.id }, data: { activeVersionId: version.id } });
  });
  console.log(`Skill ${source.slug} created`);
}

export async function seedSkills(prisma: PrismaClient, skillsDir: string) {
  for (const source of skillSources(resolve(skillsDir))) {
    await seedSkill(prisma, source);
  }
}

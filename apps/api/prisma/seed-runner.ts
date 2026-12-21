import { readdir, readFile, stat } from 'fs/promises';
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

const SEEDED_NOTE = 'Seeded from the skills folder';
const UPDATED_NOTE = 'Updated from the skills folder';

const exists = (path: string) =>
  stat(path).then(
    () => true,
    () => false,
  );

/**
 * Every folder in the skills directory with a SKILL.md is a skill: a workflow skill when its
 * frontmatter names an output schema, a knowledge skill otherwise. The shared folder holds the
 * QA standards every step uses.
 */
async function skillSources(skillsDir: string): Promise<SkillSource[]> {
  const folders = (await readdir(skillsDir, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory() && entry.name !== SHARED_SKILLS_FOLDER)
    .map((entry) => entry.name)
    .sort();
  const sources: SkillSource[] = [];
  for (const slug of folders) {
    const path = join(skillsDir, slug, SKILL_FILE_NAME);
    if (!(await exists(path))) continue;
    const { frontmatter } = parseSkillDocument(await readFile(path, 'utf8'));
    sources.push({ slug, kind: frontmatter.outputSchema ? 'skill' : 'knowledge', path });
  }
  sources.push({
    slug: SKILL_SLUGS.qaStandards,
    kind: 'standard',
    path: join(skillsDir, SHARED_SKILLS_FOLDER, QA_STANDARDS_FILE_NAME),
  });
  return sources;
}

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

/**
 * A skill already in the database gets the folder's content as a new version only while its
 * active version is still one the seed wrote; edits made in the app are never overwritten.
 */
async function updateSeededSkill(
  prisma: PrismaClient,
  skillId: string,
  slug: string,
  content: string,
): Promise<void> {
  const skill = await prisma.skill.findUniqueOrThrow({
    where: { id: skillId },
    select: { activeVersion: { select: { content: true, changeNote: true } } },
  });
  const active = skill.activeVersion;
  if (active?.content === content) {
    console.log(`Skill ${slug} is up to date`);
    return;
  }
  if (active && active.changeNote !== SEEDED_NOTE && active.changeNote !== UPDATED_NOTE) {
    console.log(`Skill ${slug} was edited in the app, keeping that version`);
    return;
  }
  const { frontmatter } = parseSkillDocument(content);
  await prisma.$transaction(async (tx) => {
    const latest = await tx.skillVersion.findFirst({
      where: { skillId },
      orderBy: { version: 'desc' },
      select: { version: true },
    });
    const version = await tx.skillVersion.create({
      data: {
        skillId,
        version: (latest?.version ?? 0) + 1,
        content,
        outputSchema: frontmatter.outputSchema ?? null,
        changeNote: UPDATED_NOTE,
      },
    });
    await tx.skill.update({
      where: { id: skillId },
      data: {
        activeVersionId: version.id,
        name: frontmatter.name,
        description: frontmatter.description,
        isProtected: true,
      },
    });
  });
  console.log(`Skill ${slug} updated`);
}

async function seedSkill(prisma: PrismaClient, source: SkillSource) {
  const content = (await readFile(source.path, 'utf8')).trim();
  const existing = await prisma.skill.findUnique({
    where: { slug: source.slug },
    select: { id: true },
  });
  if (existing) {
    await updateSeededSkill(prisma, existing.id, source.slug, content);
    return;
  }
  const { frontmatter } = parseSkillDocument(content);
  await prisma.$transaction(async (tx) => {
    const skill = await tx.skill.create({
      data: {
        slug: source.slug,
        kind: source.kind,
        name: frontmatter.name,
        description: frontmatter.description,
        isProtected: true,
      },
    });
    const version = await tx.skillVersion.create({
      data: {
        skillId: skill.id,
        version: 1,
        content,
        outputSchema: frontmatter.outputSchema ?? null,
        changeNote: SEEDED_NOTE,
      },
    });
    await tx.skill.update({ where: { id: skill.id }, data: { activeVersionId: version.id } });
  });
  console.log(`Skill ${source.slug} created`);
}

export async function seedSkills(prisma: PrismaClient, skillsDir: string) {
  for (const source of await skillSources(resolve(skillsDir))) {
    await seedSkill(prisma, source);
  }
}

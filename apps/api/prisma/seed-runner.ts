import { readdir, readFile, stat } from 'fs/promises';
import { join, resolve } from 'path';
import type { PrismaClient, SkillKind } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { z } from 'zod';
import {
  QA_STANDARDS_FILE_NAME,
  SHARED_SKILLS_FOLDER,
  SKILL_FILE_NAME,
  SKILL_SLUGS,
  type PermissionKey,
  type SystemOrgRoleKey,
} from '@quality-intelligence/shared/tokens';
import { emailSchema, passwordSchema, personNameSchema } from '@quality-intelligence/shared/types';
import { BCRYPT_SALT_ROUNDS } from '../src/common/constants';
import { parseSkillDocument } from '../src/skills/skill-document';
import { syncSystemRoles } from '../src/rbac/system-roles';

const seedEnvSchema = z.object({
  SEED_ORGANIZATION_NAME: z.string().trim().min(1).max(120).default('Default organisation'),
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

/**
 * How a seeded user joins the organisation: an owner (also a platform administrator), a
 * system organisation role, or a custom organisation role with the given permissions.
 */
export type SeedMembership =
  | { kind: 'owner' }
  | { kind: 'system'; role: SystemOrgRoleKey }
  | { kind: 'custom'; key: string; name: string; permissions: PermissionKey[] };

/** Finds the seed organisation by name, or creates it with its system roles. */
export async function seedOrganization(prisma: PrismaClient, name: string): Promise<string> {
  const slug =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'default';
  const organization = await prisma.organization.upsert({
    where: { slug },
    create: { name, slug },
    update: {},
    select: { id: true },
  });
  await syncSystemRoles(prisma, organization.id);
  return organization.id;
}

async function membershipRole(
  prisma: PrismaClient,
  organizationId: string,
  membership: SeedMembership,
): Promise<string> {
  if (membership.kind === 'custom') {
    const role = await prisma.role.upsert({
      where: {
        organizationId_scope_key: { organizationId, scope: 'organization', key: membership.key },
      },
      create: {
        organizationId,
        scope: 'organization',
        key: membership.key,
        name: membership.name,
        permissions: { create: membership.permissions.map((permission) => ({ permission })) },
      },
      update: {},
      select: { id: true },
    });
    return role.id;
  }
  const key = membership.kind === 'owner' ? 'org-owner' : membership.role;
  const role = await prisma.role.findUniqueOrThrow({
    where: { organizationId_scope_key: { organizationId, scope: 'organization', key } },
    select: { id: true },
  });
  return role.id;
}

export async function seedUser(
  prisma: PrismaClient,
  user: Pick<
    SeedEnv,
    'SEED_USER_EMAIL' | 'SEED_USER_PASSWORD' | 'SEED_USER_FIRST_NAME' | 'SEED_USER_LAST_NAME'
  > &
    Partial<Pick<SeedEnv, 'SEED_ORGANIZATION_NAME'>>,
  membership: SeedMembership = { kind: 'owner' },
): Promise<string> {
  const organizationId = await seedOrganization(
    prisma,
    user.SEED_ORGANIZATION_NAME ?? 'Default organisation',
  );
  const existing = await prisma.user.findUnique({
    where: { email: user.SEED_USER_EMAIL },
    select: { id: true },
  });
  if (existing) {
    console.log('Seed user already exists, skipping');
    return existing.id;
  }
  const roleId = await membershipRole(prisma, organizationId, membership);
  const created = await prisma.user.create({
    data: {
      email: user.SEED_USER_EMAIL,
      passwordHash: await bcrypt.hash(user.SEED_USER_PASSWORD, BCRYPT_SALT_ROUNDS),
      firstName: user.SEED_USER_FIRST_NAME,
      lastName: user.SEED_USER_LAST_NAME,
      isPlatformAdmin: membership.kind === 'owner',
      membership: { create: { organizationId, roleId } },
    },
    select: { id: true },
  });
  console.log('Seed user created');
  return created.id;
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

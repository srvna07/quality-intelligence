import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PROJECT_MESSAGES } from '@quality-intelligence/shared/tokens';
import type {
  Environment,
  EnvironmentData,
  Project,
  ProjectCreateData,
  ProjectData,
} from '@quality-intelligence/shared/types';
import { PrismaService } from '../prisma/prisma.service';
import { ProjectAccessService } from './project-access.service';
import { CryptoService } from '../common/crypto/crypto.service';
import { isUniqueViolation } from '../common/utils/prisma-error.util';
import { toSlug } from '../common/utils/slug.util';
import { PROJECT_SLUG_FALLBACK } from '../common/constants';
import { environmentSelect, projectSelect, toEnvironment, toProject } from './projects.select';

export interface EnvironmentSecrets {
  id: string;
  projectId: string;
  baseUrl: string;
  testUsername: string | null;
  testPassword: string | null;
}

@Injectable()
export class ProjectsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly access: ProjectAccessService,
  ) {}

  /** Lists projects; pass the ids a user may see, or null for all. */
  async list(projectIds: string[] | null = null): Promise<Project[]> {
    const rows = await this.prisma.project.findMany({
      where: projectIds === null ? undefined : { id: { in: projectIds } },
      select: projectSelect,
      orderBy: { name: 'asc' },
    });
    return rows.map(toProject);
  }

  async get(projectId: string): Promise<Project> {
    const row = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: projectSelect,
    });
    if (!row) throw new NotFoundException(PROJECT_MESSAGES.projectNotFound);
    return toProject(row);
  }

  /** Creates a project in the creator's organisation and makes the creator its administrator. */
  async create(
    { environments, ...data }: ProjectCreateData,
    organizationId: string,
    creatorId: string,
  ): Promise<Project> {
    if (data.ownerId) await this.assertOwner(organizationId, data.ownerId);
    const slug = await this.uniqueSlug(data.name);
    const row = await this.prisma.$transaction(async (tx) => {
      const created = await tx.project
        .create({
          data: {
            ...data,
            ownerId: data.ownerId ?? creatorId,
            organizationId,
            slug,
            environments: {
              create: environments.map((environment) => ({
                name: environment.name,
                baseUrl: environment.baseUrl,
                testUsername: environment.testUsername ?? null,
                testPasswordEncrypted: environment.testPassword
                  ? this.crypto.encrypt(environment.testPassword)
                  : null,
              })),
            },
          },
          select: { id: true },
        })
        .catch(this.rethrowConflict(PROJECT_MESSAGES.keyTaken));
      await this.access.addCreator(tx, organizationId, created.id, creatorId);
      return tx.project.findUniqueOrThrow({ where: { id: created.id }, select: projectSelect });
    });
    return toProject(row);
  }

  async update(projectId: string, data: Partial<ProjectData>): Promise<Project> {
    const project = await this.get(projectId);
    if (data.ownerId) await this.assertOwner(project.organizationId, data.ownerId);
    const row = await this.prisma.project
      .update({
        where: { id: projectId },
        data,
        select: projectSelect,
      })
      .catch(this.rethrowConflict(PROJECT_MESSAGES.keyTaken));
    return toProject(row);
  }

  private async assertOwner(organizationId: string, userId: string): Promise<void> {
    const member = await this.prisma.organizationMember.findFirst({
      where: { organizationId, userId, status: 'active', user: { deletedAt: null } },
      select: { userId: true },
    });
    if (!member) throw new BadRequestException(PROJECT_MESSAGES.ownerInvalid);
  }

  async createEnvironment(projectId: string, data: EnvironmentData): Promise<Environment> {
    await this.get(projectId);
    const row = await this.prisma.environment
      .create({
        data: {
          projectId,
          name: data.name,
          baseUrl: data.baseUrl,
          testUsername: data.testUsername ?? null,
          testPasswordEncrypted: data.testPassword ? this.crypto.encrypt(data.testPassword) : null,
        },
        select: environmentSelect,
      })
      .catch(this.rethrowConflict(PROJECT_MESSAGES.environmentExists));
    return toEnvironment(row);
  }

  async updateEnvironment(
    projectId: string,
    environmentId: string,
    data: Partial<EnvironmentData>,
  ): Promise<Environment> {
    await this.requireEnvironment(projectId, environmentId);
    const row = await this.prisma.environment
      .update({
        where: { id: environmentId },
        data: {
          name: data.name,
          baseUrl: data.baseUrl,
          testUsername: data.testUsername,
          testPasswordEncrypted: this.passwordUpdate(data),
        },
        select: environmentSelect,
      })
      .catch(this.rethrowConflict(PROJECT_MESSAGES.environmentExists));
    return toEnvironment(row);
  }

  async remove(projectId: string): Promise<void> {
    await this.get(projectId);
    await this.prisma.project.delete({ where: { id: projectId } });
  }

  async removeEnvironment(projectId: string, environmentId: string): Promise<void> {
    await this.requireEnvironment(projectId, environmentId);
    await this.prisma.environment.delete({ where: { id: environmentId } });
  }

  async findEnvironment(projectId: string, environmentId: string) {
    return this.prisma.environment.findFirst({
      where: { id: environmentId, projectId },
      select: { id: true },
    });
  }

  async getEnvironmentSecrets(environmentId: string): Promise<EnvironmentSecrets> {
    const row = await this.prisma.environment.findUnique({
      where: { id: environmentId },
      select: environmentSelect,
    });
    if (!row) throw new NotFoundException(PROJECT_MESSAGES.environmentNotFound);
    return {
      id: row.id,
      projectId: row.projectId,
      baseUrl: row.baseUrl,
      testUsername: row.testUsername,
      testPassword: this.crypto.decryptOptional(row.testPasswordEncrypted),
    };
  }

  private async uniqueSlug(name: string): Promise<string> {
    const base = toSlug(name) || PROJECT_SLUG_FALLBACK;
    const taken = await this.prisma.project.findMany({
      where: { slug: { startsWith: base } },
      select: { slug: true },
    });
    const slugs = new Set(taken.map((row) => row.slug));
    let candidate = base;
    for (let suffix = 2; slugs.has(candidate); suffix += 1) candidate = `${base}-${suffix}`;
    return candidate;
  }

  private async requireEnvironment(projectId: string, environmentId: string) {
    const environment = await this.findEnvironment(projectId, environmentId);
    if (!environment) throw new NotFoundException(PROJECT_MESSAGES.environmentNotFound);
    return environment;
  }

  private passwordUpdate(data: Partial<EnvironmentData>): string | null | undefined {
    if (data.testPassword) return this.crypto.encrypt(data.testPassword);
    return data.clearTestPassword ? null : undefined;
  }

  private rethrowConflict(message: string) {
    return (error: unknown): never => {
      if (isUniqueViolation(error)) throw new ConflictException(message);
      throw error;
    };
  }
}

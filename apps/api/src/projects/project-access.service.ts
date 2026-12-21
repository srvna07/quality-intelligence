import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PROJECT_MESSAGES } from '@quality-intelligence/shared/tokens';
import type { ProjectMember, UserProfile } from '@quality-intelligence/shared/types';
import { PrismaService } from '../prisma/prisma.service';

type Actor = Pick<UserProfile, 'id' | 'role'>;

/**
 * Project-level isolation. Admins can open every project; everyone else only the projects
 * they are a member of. Every project-scoped request goes through this check.
 */
@Injectable()
export class ProjectAccessService {
  constructor(private readonly prisma: PrismaService) {}

  async canAccess(user: Actor, projectId: string): Promise<boolean> {
    if (user.role === 'admin') return true;
    const membership = await this.prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: user.id } },
      select: { projectId: true },
    });
    return membership !== null;
  }

  /** Throws 404 so that a non-member cannot tell whether a project exists. */
  async assertAccess(user: Actor, projectId: string): Promise<void> {
    if (!(await this.canAccess(user, projectId))) {
      throw new NotFoundException(PROJECT_MESSAGES.projectNotFound);
    }
  }

  /** The projects a user may see, or null for all of them (admins). */
  async accessibleProjectIds(user: Actor): Promise<string[] | null> {
    if (user.role === 'admin') return null;
    const rows = await this.prisma.projectMember.findMany({
      where: { userId: user.id },
      select: { projectId: true },
    });
    return rows.map((row) => row.projectId);
  }

  async members(projectId: string): Promise<ProjectMember[]> {
    const rows = await this.prisma.projectMember.findMany({
      where: { projectId },
      include: { user: true },
      orderBy: { user: { email: 'asc' } },
    });
    return rows.map((row) => ({
      userId: row.userId,
      email: row.user.email,
      firstName: row.user.firstName,
      lastName: row.user.lastName,
      role: row.user.role,
      active: row.user.deletedAt === null,
      addedAt: row.createdAt,
    }));
  }

  /** Active users who are not members yet, so a lead can add them without full user admin. */
  async candidates(projectId: string): Promise<ProjectMember[]> {
    const rows = await this.prisma.user.findMany({
      where: { deletedAt: null, projectMembers: { none: { projectId } } },
      orderBy: { email: 'asc' },
    });
    return rows.map((row) => ({
      userId: row.id,
      email: row.email,
      firstName: row.firstName,
      lastName: row.lastName,
      role: row.role,
      active: true,
      addedAt: row.createdAt,
    }));
  }

  async addMember(projectId: string, userId: string, addedById: string): Promise<ProjectMember[]> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: { id: true },
    });
    if (!user) throw new BadRequestException(PROJECT_MESSAGES.memberUserInvalid);
    try {
      await this.prisma.projectMember.create({ data: { projectId, userId, addedById } });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException(PROJECT_MESSAGES.memberExists);
      }
      throw error;
    }
    return this.members(projectId);
  }

  async removeMember(projectId: string, userId: string): Promise<ProjectMember[]> {
    const { count } = await this.prisma.projectMember.deleteMany({ where: { projectId, userId } });
    if (count === 0) throw new NotFoundException(PROJECT_MESSAGES.memberNotFound);
    return this.members(projectId);
  }

  /** Makes the creator of a project a member, so a QA lead keeps access to what they create. */
  async addCreator(projectId: string, userId: string): Promise<void> {
    await this.prisma.projectMember.upsert({
      where: { projectId_userId: { projectId, userId } },
      create: { projectId, userId, addedById: userId },
      update: {},
    });
  }
}

import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma, type User } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import {
  API_TOKEN_MAX_PER_USER,
  API_TOKEN_PREFIX,
  USER_MESSAGES,
} from '@quality-intelligence/shared/tokens';
import type {
  ApiToken,
  ChangePasswordInput,
  CreateUserInput,
  CreatedApiToken,
  ManagedUser,
  UpdateUserInput,
} from '@quality-intelligence/shared/types';
import { z } from 'zod';
import { createApiTokenInputSchema } from '@quality-intelligence/shared/types';
import { BCRYPT_SALT_ROUNDS, DAY_MS } from '../common/constants';
import { generateToken, hashToken } from '../common/utils/token.util';
import { PrismaService } from '../prisma/prisma.service';

const API_TOKEN_BYTES = 32;
const API_TOKEN_PREFIX_LENGTH = 12;

const toManaged = (row: User): ManagedUser => ({
  id: row.id,
  email: row.email,
  firstName: row.firstName,
  lastName: row.lastName,
  role: row.role,
  active: row.deletedAt === null,
  locked: Boolean(row.lockedUntil && row.lockedUntil > new Date()),
  lastLoginAt: row.lastLoginAt,
  createdAt: row.createdAt,
});

const toApiToken = (row: Prisma.ApiTokenGetPayload<object>): ApiToken => ({
  id: row.id,
  name: row.name,
  prefix: row.prefix,
  expiresAt: row.expiresAt,
  lastUsedAt: row.lastUsedAt,
  revokedAt: row.revokedAt,
  createdAt: row.createdAt,
});

/** User administration (admins) and each user's own password and access tokens. */
@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(): Promise<ManagedUser[]> {
    const rows = await this.prisma.user.findMany({
      orderBy: [{ deletedAt: 'asc' }, { email: 'asc' }],
    });
    return rows.map(toManaged);
  }

  async create(input: CreateUserInput): Promise<ManagedUser> {
    try {
      const row = await this.prisma.user.create({
        data: {
          email: input.email,
          firstName: input.firstName,
          lastName: input.lastName,
          role: input.role,
          passwordHash: await bcrypt.hash(input.password, BCRYPT_SALT_ROUNDS),
        },
      });
      return toManaged(row);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException(USER_MESSAGES.emailTaken);
      }
      throw error;
    }
  }

  async update(actorId: string, userId: string, input: UpdateUserInput): Promise<ManagedUser> {
    const user = await this.find(userId);
    if (input.role && input.role !== user.role) {
      if (actorId === userId) throw new BadRequestException(USER_MESSAGES.cannotChangeSelf);
      if (user.role === 'admin') await this.assertAnotherAdmin(userId);
    }
    return toManaged(await this.prisma.user.update({ where: { id: userId }, data: input }));
  }

  /** Deactivating signs the user out everywhere and revokes their access tokens. */
  async deactivate(actorId: string, userId: string): Promise<ManagedUser> {
    const user = await this.find(userId);
    if (actorId === userId) throw new BadRequestException(USER_MESSAGES.cannotChangeSelf);
    if (user.role === 'admin') await this.assertAnotherAdmin(userId);
    const now = new Date();
    const [row] = await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: userId }, data: { deletedAt: now } }),
      this.prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      }),
      this.prisma.apiToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      }),
    ]);
    return toManaged(row);
  }

  async reactivate(userId: string): Promise<ManagedUser> {
    await this.find(userId);
    return toManaged(
      await this.prisma.user.update({
        where: { id: userId },
        data: { deletedAt: null, failedLoginCount: 0, lockedUntil: null },
      }),
    );
  }

  async resetPassword(userId: string, password: string): Promise<ManagedUser> {
    await this.find(userId);
    const now = new Date();
    const [row] = await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: {
          passwordHash: await bcrypt.hash(password, BCRYPT_SALT_ROUNDS),
          failedLoginCount: 0,
          lockedUntil: null,
        },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      }),
    ]);
    return toManaged(row);
  }

  /** Changing your password ends your other sessions. */
  async changePassword(userId: string, input: ChangePasswordInput): Promise<void> {
    const user = await this.find(userId);
    if (!(await bcrypt.compare(input.currentPassword, user.passwordHash))) {
      throw new UnauthorizedException(USER_MESSAGES.currentPasswordWrong);
    }
    if (input.currentPassword === input.newPassword) {
      throw new BadRequestException(USER_MESSAGES.passwordReused);
    }
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { passwordHash: await bcrypt.hash(input.newPassword, BCRYPT_SALT_ROUNDS) },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
  }

  async listTokens(userId: string): Promise<ApiToken[]> {
    const rows = await this.prisma.apiToken.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(toApiToken);
  }

  /** The secret is shown once; only its SHA-256 hash is stored. */
  async createToken(
    userId: string,
    input: z.output<typeof createApiTokenInputSchema>,
  ): Promise<CreatedApiToken> {
    const active = await this.prisma.apiToken.count({ where: { userId, revokedAt: null } });
    if (active >= API_TOKEN_MAX_PER_USER)
      throw new BadRequestException(USER_MESSAGES.tooManyTokens);
    const token = `${API_TOKEN_PREFIX}${generateToken(API_TOKEN_BYTES)}`;
    const row = await this.prisma.apiToken.create({
      data: {
        userId,
        name: input.name,
        prefix: token.slice(0, API_TOKEN_PREFIX_LENGTH),
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + input.expiresInDays * DAY_MS),
      },
    });
    return { ...toApiToken(row), token };
  }

  async revokeToken(userId: string, tokenId: string): Promise<void> {
    const { count } = await this.prisma.apiToken.updateMany({
      where: { id: tokenId, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (count === 0) throw new NotFoundException(USER_MESSAGES.tokenNotFound);
  }

  private async find(userId: string): Promise<User> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException(USER_MESSAGES.notFound);
    return user;
  }

  private async assertAnotherAdmin(userId: string): Promise<void> {
    const admins = await this.prisma.user.count({
      where: { role: 'admin', deletedAt: null, id: { not: userId } },
    });
    if (admins === 0) throw new BadRequestException(USER_MESSAGES.lastAdmin);
  }
}

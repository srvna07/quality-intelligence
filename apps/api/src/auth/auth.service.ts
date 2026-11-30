import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { AUTH_ERROR_MESSAGES } from '@quality-intelligence/shared/tokens';
import type { LoginInput } from '@quality-intelligence/shared/types';
import { PrismaService } from '../prisma/prisma.service';
import { getRefreshTokenTtlMs } from '../common/config/auth-cookie.config';
import { REFRESH_TOKEN_BYTES, REFRESH_TOKEN_REUSE_GRACE_MS } from '../common/constants';
import { generateToken, hashToken } from '../common/utils/token.util';
import type { JwtPayload } from './jwt.strategy';

export interface AuthSession {
  accessToken: string;
  refreshToken: string;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async login(dto: LoginInput): Promise<AuthSession> {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: { id: true, email: true, passwordHash: true, deletedAt: true },
    });
    if (!user || user.deletedAt) {
      throw new UnauthorizedException(AUTH_ERROR_MESSAGES.invalidCredentials);
    }

    const isMatch = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isMatch) {
      throw new UnauthorizedException(AUTH_ERROR_MESSAGES.invalidCredentials);
    }

    return (await this.startSession(user.id, user.email)).session;
  }

  async refresh(refreshToken: string): Promise<AuthSession> {
    const now = new Date();
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: hashToken(refreshToken) },
      select: {
        id: true,
        userId: true,
        expiresAt: true,
        revokedAt: true,
        replacedBy: { select: { revokedAt: true } },
        user: { select: { email: true, deletedAt: true } },
      },
    });
    if (!stored || stored.expiresAt <= now || stored.user.deletedAt) {
      throw new UnauthorizedException(AUTH_ERROR_MESSAGES.invalidSession);
    }

    if (stored.revokedAt) {
      if (!stored.replacedBy) {
        throw new UnauthorizedException(AUTH_ERROR_MESSAGES.invalidSession);
      }
      const withinGrace =
        now.getTime() - stored.revokedAt.getTime() <= REFRESH_TOKEN_REUSE_GRACE_MS;
      if (withinGrace && !stored.replacedBy.revokedAt) {
        return (await this.startSession(stored.userId, stored.user.email)).session;
      }
      await this.revokeAllSessions(stored.userId);
      this.logger.warn(`Refresh token reuse detected, all sessions revoked for ${stored.userId}`);
      throw new UnauthorizedException(AUTH_ERROR_MESSAGES.invalidSession);
    }

    const { session, tokenId } = await this.startSession(stored.userId, stored.user.email);
    await this.prisma.refreshToken.updateMany({
      where: { id: stored.id, revokedAt: null },
      data: { revokedAt: now, replacedById: tokenId },
    });
    return session;
  }

  async logout(refreshToken: string | undefined): Promise<void> {
    if (!refreshToken) return;
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: hashToken(refreshToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private async revokeAllSessions(userId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private async startSession(
    userId: string,
    email: string,
  ): Promise<{ session: AuthSession; tokenId: string }> {
    const refreshToken = generateToken(REFRESH_TOKEN_BYTES);
    const { id: tokenId } = await this.prisma.refreshToken.create({
      data: {
        userId,
        tokenHash: hashToken(refreshToken),
        expiresAt: new Date(Date.now() + getRefreshTokenTtlMs()),
      },
      select: { id: true },
    });
    const payload: JwtPayload = { sub: userId, email };
    const accessToken = await this.jwtService.signAsync(payload);
    return { session: { accessToken, refreshToken }, tokenId };
  }
}

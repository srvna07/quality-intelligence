import { HttpStatus, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { AUTH_ERROR_MESSAGES } from '@quality-intelligence/shared/tokens';
import type { LoginInput } from '@quality-intelligence/shared/types';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { getConfig } from '../common/config/env.config';
import { MINUTE_MS } from '../common/constants';
import { getRefreshTokenTtlMs } from '../common/config/auth-cookie.config';
import { REFRESH_TOKEN_BYTES, REFRESH_TOKEN_REUSE_GRACE_MS } from '../common/constants';
import { generateToken, hashToken } from '../common/utils/token.util';
import type { JwtPayload } from './jwt.strategy';

// A valid bcrypt hash of a random value, used to keep timing equal for unknown emails.
const DUMMY_HASH = '$2b$12$a8DUTdAyPt7CsCY0OrI7kuvP.QgNypjSvEZBYA.kcVVm2pmYjMmEa';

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
    private readonly audit: AuditService,
  ) {}

  async login(dto: LoginInput): Promise<AuthSession> {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: {
        id: true,
        email: true,
        passwordHash: true,
        deletedAt: true,
        failedLoginCount: true,
        lockedUntil: true,
        membership: { select: { status: true, organizationId: true } },
      },
    });
    if (!user || user.deletedAt) {
      // Compare anyway so unknown emails take as long as known ones.
      await bcrypt.compare(dto.password, DUMMY_HASH);
      this.recordLogin(null, HttpStatus.UNAUTHORIZED);
      throw new UnauthorizedException(AUTH_ERROR_MESSAGES.invalidCredentials);
    }
    const now = new Date();
    if (user.lockedUntil && user.lockedUntil > now) {
      this.recordLogin(user.id, HttpStatus.UNAUTHORIZED, 'locked', user.membership?.organizationId);
      throw new UnauthorizedException(AUTH_ERROR_MESSAGES.accountLocked);
    }

    const isMatch = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isMatch) {
      await this.registerFailure(user.id, user.failedLoginCount, now);
      this.recordLogin(
        user.id,
        HttpStatus.UNAUTHORIZED,
        undefined,
        user.membership?.organizationId,
      );
      throw new UnauthorizedException(AUTH_ERROR_MESSAGES.invalidCredentials);
    }
    // Told only after the right password, so suspension cannot be probed by email alone.
    if (user.membership?.status !== 'active') {
      this.recordLogin(
        user.id,
        HttpStatus.UNAUTHORIZED,
        'suspended',
        user.membership?.organizationId,
      );
      throw new UnauthorizedException(AUTH_ERROR_MESSAGES.accountSuspended);
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: now },
    });
    this.recordLogin(user.id, HttpStatus.OK, undefined, user.membership?.organizationId);
    return (await this.startSession(user.id, user.email)).session;
  }

  /** Locks the account for a while after too many wrong passwords in a row. */
  private async registerFailure(userId: string, previous: number, now: Date): Promise<void> {
    const { LOGIN_MAX_FAILED_ATTEMPTS, LOGIN_LOCKOUT_MINUTES } = getConfig();
    const failures = previous + 1;
    const locks = failures >= LOGIN_MAX_FAILED_ATTEMPTS;
    await this.prisma.user.update({
      where: { id: userId },
      data: locks
        ? {
            failedLoginCount: 0,
            lockedUntil: new Date(now.getTime() + LOGIN_LOCKOUT_MINUTES * MINUTE_MS),
          }
        : { failedLoginCount: failures },
    });
    if (locks) this.logger.warn(`Account ${userId} locked after ${failures} failed sign-ins`);
  }

  private recordLogin(
    userId: string | null,
    statusCode: number,
    suffix?: string,
    organizationId?: string,
  ): void {
    this.audit.record({
      action: suffix ? `AuthController.login.${suffix}` : 'AuthController.login',
      userId,
      organizationId: organizationId ?? null,
      route: '/api/v1/auth/login',
      statusCode,
    });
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
        user: {
          select: { email: true, deletedAt: true, membership: { select: { status: true } } },
        },
      },
    });
    if (
      !stored ||
      stored.expiresAt <= now ||
      stored.user.deletedAt ||
      stored.user.membership?.status !== 'active'
    ) {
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

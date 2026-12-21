import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import { API_TOKEN_PREFIX, AUTH_ERROR_MESSAGES } from '@quality-intelligence/shared/tokens';
import type { UserProfile } from '@quality-intelligence/shared/types';
import { setCurrentUserId } from '../common/logging/request-context';
import { hashToken } from '../common/utils/token.util';
import { PrismaService } from '../prisma/prisma.service';

const BEARER = /^Bearer\s+(\S+)$/i;
const LAST_USED_UPDATE_MS = 60_000;

/** Authenticates MCP clients with a personal access token (never a browser session). */
@Injectable()
export class McpTokenGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request & { user?: UserProfile }>();
    const token = BEARER.exec(request.header('authorization') ?? '')?.[1];
    if (!token?.startsWith(API_TOKEN_PREFIX)) {
      throw new UnauthorizedException(AUTH_ERROR_MESSAGES.unauthenticated);
    }
    const row = await this.prisma.apiToken.findUnique({
      where: { tokenHash: hashToken(token) },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            role: true,
            deletedAt: true,
          },
        },
      },
    });
    const now = new Date();
    if (!row || row.revokedAt || (row.expiresAt && row.expiresAt <= now) || row.user.deletedAt) {
      throw new UnauthorizedException(AUTH_ERROR_MESSAGES.unauthenticated);
    }
    if (!row.lastUsedAt || now.getTime() - row.lastUsedAt.getTime() > LAST_USED_UPDATE_MS) {
      await this.prisma.apiToken.update({ where: { id: row.id }, data: { lastUsedAt: now } });
    }
    const user: UserProfile = {
      id: row.user.id,
      email: row.user.email,
      firstName: row.user.firstName,
      lastName: row.user.lastName,
      role: row.user.role,
    };
    request.user = user;
    setCurrentUserId(user.id);
    return true;
  }
}

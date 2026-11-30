import { Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { AUTH_ERROR_MESSAGES } from '@quality-intelligence/shared/tokens';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  handleRequest<TUser = unknown>(err: unknown, user: TUser): TUser {
    if (err || !user) {
      throw new UnauthorizedException(AUTH_ERROR_MESSAGES.unauthenticated);
    }
    return user;
  }
}

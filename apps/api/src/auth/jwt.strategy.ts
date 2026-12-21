import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AUTH_ERROR_MESSAGES } from '@quality-intelligence/shared/tokens';
import type { UserProfile } from '@quality-intelligence/shared/types';
import { PrismaService } from '../prisma/prisma.service';
import { getJwtOptions } from '../common/config/jwt.config';
import { JWT_ALGORITHM } from '../common/constants';
import { setCurrentUserId } from '../common/logging/request-context';

export interface JwtPayload {
  sub: string;
  email: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly prisma: PrismaService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: getJwtOptions().secret,
      issuer: getJwtOptions().issuer,
      algorithms: [JWT_ALGORITHM],
    });
  }

  async validate(payload: JwtPayload): Promise<UserProfile> {
    const user = await this.prisma.user.findFirst({
      where: { id: payload.sub, deletedAt: null },
      select: { id: true, email: true, firstName: true, lastName: true, role: true },
    });
    if (!user) {
      throw new UnauthorizedException(AUTH_ERROR_MESSAGES.userInactive);
    }
    setCurrentUserId(user.id);
    return user;
  }
}

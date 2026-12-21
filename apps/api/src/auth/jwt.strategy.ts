import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AUTH_ERROR_MESSAGES } from '@quality-intelligence/shared/tokens';
import type { UserProfile } from '@quality-intelligence/shared/types';
import { RbacService } from '../rbac/rbac.service';
import { getJwtOptions } from '../common/config/jwt.config';
import { JWT_ALGORITHM } from '../common/constants';
import { setCurrentUserId } from '../common/logging/request-context';

export interface JwtPayload {
  sub: string;
  email: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly rbac: RbacService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: getJwtOptions().secret,
      issuer: getJwtOptions().issuer,
      algorithms: [JWT_ALGORITHM],
    });
  }

  async validate(payload: JwtPayload): Promise<UserProfile> {
    // Loaded on every request so suspension, deactivation and role changes apply at once.
    const user = await this.rbac.loadProfile(payload.sub);
    if (!user) {
      throw new UnauthorizedException(AUTH_ERROR_MESSAGES.userInactive);
    }
    setCurrentUserId(user.id);
    return user;
  }
}

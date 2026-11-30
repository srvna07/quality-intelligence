import { getConfig } from './env.config';

export function getJwtOptions() {
  const { JWT_SECRET, JWT_EXPIRES_IN, JWT_ISSUER } = getConfig();
  return { secret: JWT_SECRET, expiresIn: JWT_EXPIRES_IN, issuer: JWT_ISSUER };
}

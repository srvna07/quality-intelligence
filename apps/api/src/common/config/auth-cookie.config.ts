import type { CookieOptions } from 'express';
import { DAY_MS, REFRESH_COOKIE_PATH } from '../constants';
import { getConfig } from './env.config';

export function getRefreshTokenTtlMs(): number {
  return getConfig().REFRESH_TOKEN_TTL_DAYS * DAY_MS;
}

export function getRefreshCookieOptions(): CookieOptions {
  const { REFRESH_COOKIE_SECURE, REFRESH_COOKIE_SAME_SITE } = getConfig();
  return {
    httpOnly: true,
    secure: REFRESH_COOKIE_SECURE,
    sameSite: REFRESH_COOKIE_SAME_SITE,
    path: REFRESH_COOKIE_PATH,
  };
}

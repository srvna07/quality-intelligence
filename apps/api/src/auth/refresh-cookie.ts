import type { Request, Response } from 'express';
import { REFRESH_COOKIE_NAME } from '@quality-intelligence/shared/tokens';
import { getRefreshCookieOptions, getRefreshTokenTtlMs } from '../common/config/auth-cookie.config';

export function setRefreshCookie(res: Response, token: string) {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    ...getRefreshCookieOptions(),
    maxAge: getRefreshTokenTtlMs(),
  });
}

export function clearRefreshCookie(res: Response) {
  res.clearCookie(REFRESH_COOKIE_NAME, getRefreshCookieOptions());
}

export function readRefreshCookie(req: Request): string | undefined {
  const prefix = `${REFRESH_COOKIE_NAME}=`;
  const cookie = req.headers.cookie
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix));
  return cookie ? decodeURIComponent(cookie.slice(prefix.length)) : undefined;
}

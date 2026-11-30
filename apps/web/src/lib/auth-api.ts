import { API_ROUTES } from '@quality-intelligence/shared/tokens';
import { loginResponseSchema, userProfileSchema } from '@quality-intelligence/shared/types';
import type { LoginInput, UserProfile } from '@quality-intelligence/shared/types';
import { fetchJson, withAuth } from './api-client';

export interface AuthSession {
  token: string;
  user: UserProfile;
}

const withSessionCookie: RequestInit = { method: 'POST', credentials: 'include' };

export async function fetchProfile(accessToken: string): Promise<UserProfile> {
  const profileData = await fetchJson(API_ROUTES.auth.me, withAuth({}, accessToken));
  return userProfileSchema.parse(profileData);
}

async function startSession(sessionData: unknown): Promise<AuthSession> {
  const { accessToken } = loginResponseSchema.parse(sessionData);
  return { token: accessToken, user: await fetchProfile(accessToken) };
}

export async function login(data: LoginInput): Promise<AuthSession> {
  const loginData = await fetchJson(API_ROUTES.auth.login, {
    ...withSessionCookie,
    body: JSON.stringify(data),
  });
  return startSession(loginData);
}

let pendingRefresh: Promise<AuthSession> | null = null;

export function refreshSession(): Promise<AuthSession> {
  pendingRefresh ??= fetchJson(API_ROUTES.auth.refresh, withSessionCookie)
    .then(startSession)
    .finally(() => {
      pendingRefresh = null;
    });
  return pendingRefresh;
}

export async function logout(): Promise<void> {
  await fetchJson(API_ROUTES.auth.logout, withSessionCookie);
}

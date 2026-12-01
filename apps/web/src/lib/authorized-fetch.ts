import { PROJECT_CONTEXT_HEADERS } from '@quality-intelligence/shared/tokens';
import { store } from '../store';
import { clearAuth, setAuth } from '../store/slices/auth-slice';
import { ApiError, HTTP_STATUS, fetchJson, withAuth, withHeaders } from './api-client';
import { refreshSession } from './auth-api';

function withProjectContext(options: RequestInit): RequestInit {
  const { projectId, environmentId } = store.getState().projectContext;
  return withHeaders(options, {
    [PROJECT_CONTEXT_HEADERS.project]: projectId,
    [PROJECT_CONTEXT_HEADERS.environment]: environmentId,
  });
}

export async function getAccessToken(): Promise<string> {
  const { token } = store.getState().auth;
  if (token) return token;
  const session = await refreshSession();
  store.dispatch(setAuth(session));
  return session.token;
}

export async function authFetch<T>(
  endpoint: string,
  options: RequestInit,
  send: (endpoint: string, options: RequestInit) => Promise<T>,
): Promise<T> {
  const contextOptions = withProjectContext(options);
  try {
    return await send(endpoint, withAuth(contextOptions, store.getState().auth.token));
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== HTTP_STATUS.UNAUTHORIZED) throw error;
  }

  const session = await refreshSession().catch((error: unknown) => {
    store.dispatch(clearAuth());
    throw error;
  });
  store.dispatch(setAuth(session));
  return send(endpoint, withAuth(contextOptions, session.token));
}

export function authFetchJson<T = unknown>(endpoint: string, options: RequestInit = {}) {
  return authFetch<T>(endpoint, options, fetchJson<T>);
}

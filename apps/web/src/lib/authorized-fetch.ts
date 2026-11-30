import { store } from '../store';
import { clearAuth, setAuth } from '../store/slices/auth-slice';
import { ApiError, HTTP_STATUS, fetchJson, withAuth } from './api-client';
import { refreshSession } from './auth-api';

export async function authFetchJson<T = unknown>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  try {
    return await fetchJson<T>(endpoint, withAuth(options, store.getState().auth.token));
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== HTTP_STATUS.UNAUTHORIZED) throw error;
  }

  const session = await refreshSession().catch((error: unknown) => {
    store.dispatch(clearAuth());
    throw error;
  });
  store.dispatch(setAuth(session));
  return fetchJson<T>(endpoint, withAuth(options, session.token));
}

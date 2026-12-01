import { apiErrorResponseSchema } from '@quality-intelligence/shared/types';
import type { ApiFieldError } from '@quality-intelligence/shared/types';
import { env } from '../config/env';
import { messages } from '../config/messages';

const CONTENT_TYPE_HEADER = 'Content-Type';
const JSON_CONTENT_TYPE = 'application/json';
const AUTHORIZATION_HEADER = 'Authorization';
const BEARER_PREFIX = 'Bearer ';

export const HTTP_STATUS = {
  NETWORK_ERROR: 0,
  NO_CONTENT: 204,
  UNAUTHORIZED: 401,
} as const;

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly fieldErrors: ApiFieldError[] = [],
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function withAuth(options: RequestInit, authToken: string | null): RequestInit {
  const headers = new Headers(options.headers);
  if (authToken) headers.set(AUTHORIZATION_HEADER, `${BEARER_PREFIX}${authToken}`);
  return { ...options, headers };
}

export function withHeaders(
  options: RequestInit,
  values: Record<string, string | null | undefined>,
): RequestInit {
  const headers = new Headers(options.headers);
  Object.entries(values).forEach(([name, value]) => {
    if (value) headers.set(name, value);
  });
  return { ...options, headers };
}

export const jsonRequest = (method: 'POST' | 'PUT' | 'PATCH', body: unknown): RequestInit => ({
  method,
  body: JSON.stringify(body),
});

async function toApiError(res: Response): Promise<ApiError> {
  const body: unknown = await res.json().catch(() => null);
  const parsed = apiErrorResponseSchema.safeParse(body);
  if (!parsed.success) return new ApiError(messages.errors.unexpected, res.status);
  const { message, errors } = parsed.data;
  return new ApiError(Array.isArray(message) ? message.join(', ') : message, res.status, errors);
}

export async function fetchJson<T = unknown>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !(options.body instanceof FormData) && !headers.has(CONTENT_TYPE_HEADER)) {
    headers.set(CONTENT_TYPE_HEADER, JSON_CONTENT_TYPE);
  }

  let res: Response;
  try {
    res = await fetch(`${env.apiUrl}${endpoint}`, { ...options, headers });
  } catch {
    throw new ApiError(messages.errors.network(env.apiUrl), HTTP_STATUS.NETWORK_ERROR);
  }

  if (!res.ok) throw await toApiError(res);
  if (res.status === HTTP_STATUS.NO_CONTENT) return undefined as T;
  return res.json() as Promise<T>;
}

export const deleteRequest: RequestInit = { method: 'DELETE' };

export async function fetchBlob(endpoint: string, options: RequestInit = {}): Promise<Blob> {
  let res: Response;
  try {
    res = await fetch(`${env.apiUrl}${endpoint}`, options);
  } catch {
    throw new ApiError(messages.errors.network(env.apiUrl), HTTP_STATUS.NETWORK_ERROR);
  }
  if (!res.ok) throw await toApiError(res);
  return res.blob();
}

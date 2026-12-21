import { Logger } from '@nestjs/common';
import { errorSummary } from '../common/utils/error-summary.util';

export type ExternalErrorKind = 'auth' | 'not_found' | 'rate_limited' | 'unavailable' | 'invalid';

/** A failure talking to GitHub or Azure DevOps, classified so callers can explain it. */
export class ExternalApiError extends Error {
  constructor(
    readonly kind: ExternalErrorKind,
    readonly status: number | null,
    readonly retryAfterSeconds = 0,
    detail?: string,
  ) {
    super(detail ?? kind);
    this.name = 'ExternalApiError';
  }
}

export interface ExternalRequest {
  method?: 'GET' | 'POST' | 'PATCH';
  url: string;
  headers: Record<string, string>;
  body?: unknown;
  contentType?: string;
  timeoutMs?: number;
}

export interface ExternalResponse<T = unknown> {
  status: number;
  headers: Headers;
  body: T;
}

const DEFAULT_TIMEOUT_MS = 20_000;
const MAX_ATTEMPTS = 3;
/** Wait for a rate-limit reset inside the request only when it is this close. */
const MAX_INLINE_WAIT_SECONDS = 20;
const BACKOFF_BASE_MS = 500;
const RETRYABLE = new Set([500, 502, 503, 504]);

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Seconds to wait before retrying, from Retry-After or GitHub's rate-limit reset header. */
export function retryAfterSeconds(headers: Headers, now = Date.now()): number {
  const retryAfter = headers.get('retry-after');
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds)) return Math.max(0, seconds);
    const date = Date.parse(retryAfter);
    if (!Number.isNaN(date)) return Math.max(0, Math.ceil((date - now) / 1000));
  }
  const remaining = headers.get('x-ratelimit-remaining');
  const reset = headers.get('x-ratelimit-reset');
  if (remaining === '0' && reset) return Math.max(0, Number(reset) - Math.floor(now / 1000));
  return 0;
}

const isRateLimited = (response: Response) =>
  response.status === 429 ||
  (response.status === 403 &&
    (response.headers.get('x-ratelimit-remaining') === '0' || response.headers.has('retry-after')));

/**
 * One HTTP call to an external tracker with a timeout, retries on server errors and short
 * rate-limit waits, and no redirects (a redirect could send the token to another host).
 * Tokens travel only in headers and are never logged.
 */
export async function externalRequest<T = unknown>(
  logger: Logger,
  request: ExternalRequest,
): Promise<ExternalResponse<T>> {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    let response: Response;
    try {
      response = await fetch(request.url, {
        method: request.method ?? 'GET',
        headers: {
          Accept: 'application/json',
          ...(request.body !== undefined
            ? { 'Content-Type': request.contentType ?? 'application/json' }
            : {}),
          ...request.headers,
        },
        body: request.body === undefined ? undefined : JSON.stringify(request.body),
        redirect: 'manual',
        signal: AbortSignal.timeout(request.timeoutMs ?? DEFAULT_TIMEOUT_MS),
      });
    } catch (error) {
      logger.warn(`Request to ${new URL(request.url).host} failed: ${errorSummary(error)}`);
      if (attempt < MAX_ATTEMPTS) {
        await sleep(BACKOFF_BASE_MS * 2 ** (attempt - 1));
        continue;
      }
      throw new ExternalApiError('unavailable', null);
    }

    if (isRateLimited(response)) {
      const wait = retryAfterSeconds(response.headers);
      if (attempt < MAX_ATTEMPTS && wait <= MAX_INLINE_WAIT_SECONDS) {
        await sleep(Math.max(wait * 1000, BACKOFF_BASE_MS));
        continue;
      }
      throw new ExternalApiError('rate_limited', response.status, wait);
    }
    if (RETRYABLE.has(response.status) && attempt < MAX_ATTEMPTS) {
      await sleep(BACKOFF_BASE_MS * 2 ** (attempt - 1));
      continue;
    }

    const isJson = response.headers.get('content-type')?.includes('json') ?? false;
    if (response.status >= 300 || (!isJson && response.status !== 204)) {
      logger.warn(`${new URL(request.url).host} responded with status ${response.status}`);
      // Azure DevOps answers an invalid PAT with a 203 sign-in page or a redirect.
      if ([203, 301, 302, 401, 403].includes(response.status) || !isJson) {
        throw new ExternalApiError('auth', response.status);
      }
      if (response.status === 404) throw new ExternalApiError('not_found', 404);
      if (response.status === 400 || response.status === 422) {
        const detail = await response.text().catch(() => '');
        throw new ExternalApiError('invalid', response.status, 0, detail.slice(0, 500));
      }
      throw new ExternalApiError('unavailable', response.status);
    }
    const body = (response.status === 204 ? null : await response.json()) as T;
    return { status: response.status, headers: response.headers, body };
  }
  throw new ExternalApiError('unavailable', null);
}

/** Runs async work over items with a small concurrency limit. */
export async function mapLimit<T, R>(
  items: T[],
  limit: number,
  work: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await work(items[index]);
    }
  });
  await Promise.all(workers);
  return results;
}

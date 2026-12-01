import { describe, expect, it } from 'vitest';
import { ApiError } from './api-client';
import { shouldRetryQuery } from './query-client';

describe('shouldRetryQuery', () => {
  it('never retries client errors such as 401, 403 and 404', () => {
    expect(shouldRetryQuery(0, new ApiError('Not found', 404))).toBe(false);
    expect(shouldRetryQuery(0, new ApiError('Forbidden', 403))).toBe(false);
  });

  it('retries server and network errors a limited number of times', () => {
    expect(shouldRetryQuery(0, new ApiError('Bad gateway', 502))).toBe(true);
    expect(shouldRetryQuery(1, new TypeError('Failed to fetch'))).toBe(true);
    expect(shouldRetryQuery(2, new TypeError('Failed to fetch'))).toBe(false);
  });
});

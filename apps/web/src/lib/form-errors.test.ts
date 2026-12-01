import { describe, expect, it } from 'vitest';
import { messages } from '../config/messages';
import { ApiError } from './api-client';
import { getApiErrorMessage } from './form-errors';

describe('getApiErrorMessage', () => {
  it('returns null when there is no error', () => {
    expect(getApiErrorMessage(null)).toBeNull();
  });

  it('returns the API message for a general API error', () => {
    expect(getApiErrorMessage(new ApiError('Not allowed', 403))).toBe('Not allowed');
  });

  it('leaves field errors to the form', () => {
    const error = new ApiError('Invalid', 400, [{ field: 'name', message: 'Required' }]);
    expect(getApiErrorMessage(error)).toBeNull();
  });

  it('falls back to a generic message for unknown errors', () => {
    expect(getApiErrorMessage(new Error('boom'))).toBe(messages.errors.unexpected);
  });
});

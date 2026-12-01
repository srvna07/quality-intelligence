import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import type { z } from 'zod';
import { messages } from '../config/messages';
import { ApiError } from './api-client';

export function applyApiFieldErrors<T extends FieldValues>(
  error: unknown,
  schema: z.AnyZodObject,
  setError: UseFormSetError<T>,
) {
  if (!(error instanceof ApiError)) return;
  error.fieldErrors.forEach(({ field, message }) => {
    if (field in schema.shape) setError(field as Path<T>, { message });
  });
}

export function getApiErrorMessage(error: Error | null): string | null {
  if (!error) return null;
  if (!(error instanceof ApiError)) return messages.errors.unexpected;
  return error.fieldErrors.length > 0 ? null : error.message;
}

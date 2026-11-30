import { z } from 'zod';

export const apiFieldErrorSchema = z.object({
  field: z.string(),
  message: z.string(),
});
export type ApiFieldError = z.infer<typeof apiFieldErrorSchema>;

export const apiErrorResponseSchema = z.object({
  statusCode: z.number().int(),
  message: z.union([z.string(), z.array(z.string())]),
  errors: z.array(apiFieldErrorSchema).optional(),
});
export type ApiErrorResponse = z.infer<typeof apiErrorResponseSchema>;

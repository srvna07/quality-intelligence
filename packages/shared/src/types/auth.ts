import { z } from 'zod';
import {
  AUTH_VALIDATION_MESSAGES,
  EMAIL_MAX_LENGTH,
  NAME_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from '../tokens/auth';

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, AUTH_VALIDATION_MESSAGES.emailRequired)
  .max(EMAIL_MAX_LENGTH, AUTH_VALIDATION_MESSAGES.emailTooLong)
  .email(AUTH_VALIDATION_MESSAGES.emailInvalid);

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, AUTH_VALIDATION_MESSAGES.passwordTooShort)
  .max(PASSWORD_MAX_LENGTH, AUTH_VALIDATION_MESSAGES.passwordTooLong);

export const personNameSchema = z
  .string()
  .trim()
  .min(1, AUTH_VALIDATION_MESSAGES.nameRequired)
  .max(NAME_MAX_LENGTH, AUTH_VALIDATION_MESSAGES.nameTooLong);

export const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string()
    .min(1, AUTH_VALIDATION_MESSAGES.passwordRequired)
    .max(PASSWORD_MAX_LENGTH, AUTH_VALIDATION_MESSAGES.passwordTooLong),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const loginResponseSchema = z.object({ accessToken: z.string().min(1) }).strict();
export type LoginResponse = z.infer<typeof loginResponseSchema>;

export const userProfileSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  firstName: z.string(),
  lastName: z.string(),
  isPlatformAdmin: z.boolean(),
  organization: z.object({
    id: z.string().uuid(),
    name: z.string(),
    slug: z.string(),
    logoUrl: z.string().nullable(),
  }),
  orgRole: z.object({ id: z.string().uuid(), key: z.string(), name: z.string() }),
  /** Organisation-level permissions. Project permissions come from the project access route. */
  permissions: z.array(z.string()),
});
export type UserProfile = z.infer<typeof userProfileSchema>;

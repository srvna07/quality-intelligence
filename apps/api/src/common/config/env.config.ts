import { existsSync } from 'fs';
import { z } from 'zod';
import { JWT_SECRET_MIN_LENGTH } from '../constants';

const ENV_FILE = '.env';

const booleanString = z.enum(['true', 'false']).transform((value) => value === 'true');

const durationString = z
  .string()
  .regex(/^\d+(ms|s|m|h|d)$/, 'must be a duration such as 15m, 1h or 7d');

const envSchema = z
  .object({
    PORT: z.coerce.number().int().positive(),
    DATABASE_URL: z.string().url(),
    CORS_ORIGIN: z.string().url(),
    JWT_SECRET: z.string().min(JWT_SECRET_MIN_LENGTH),
    JWT_EXPIRES_IN: durationString,
    JWT_ISSUER: z.string().trim().min(1),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive(),
    REFRESH_COOKIE_SECURE: booleanString,
    REFRESH_COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']),
    SWAGGER_ENABLED: booleanString.default('false'),
  })
  .refine((env) => env.REFRESH_COOKIE_SAME_SITE !== 'none' || env.REFRESH_COOKIE_SECURE, {
    message: 'must be true when REFRESH_COOKIE_SAME_SITE is none',
    path: ['REFRESH_COOKIE_SECURE'],
  });

export type AppConfig = z.infer<typeof envSchema>;

let config: AppConfig | undefined;

function loadConfig(): AppConfig {
  if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${issues}`);
  }
  return result.data;
}

export function getConfig(): AppConfig {
  config ??= loadConfig();
  return config;
}

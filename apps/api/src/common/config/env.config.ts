import { existsSync } from 'fs';
import { resolve } from 'path';
import { z } from 'zod';
import { ENCRYPTION_KEY_BYTES, JWT_SECRET_MIN_LENGTH } from '../constants';

const ENV_FILE = '.env';

const booleanString = z.enum(['true', 'false']).transform((value) => value === 'true');

const durationString = z
  .string()
  .regex(/^\d+(ms|s|m|h|d)$/, 'must be a duration such as 15m, 1h or 7d');

const encryptionKey = z
  .string()
  .trim()
  .transform((value) => Buffer.from(value, 'base64'))
  .refine((key) => key.length === ENCRYPTION_KEY_BYTES, {
    message: `must be ${ENCRYPTION_KEY_BYTES} bytes encoded as base64`,
  });

const optionalSecret = z
  .string()
  .trim()
  .optional()
  .transform((value) => value || undefined);

const absolutePath = z
  .string()
  .trim()
  .min(1)
  .transform((value) => resolve(value));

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
    SWAGGER_ENABLED: booleanString.default(false),
    LOG_FORMAT: z.enum(['json', 'pretty']).default('pretty'),
    RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive(),
    ENCRYPTION_KEY: encryptionKey,
    LLM_BASE_URL: z
      .string()
      .trim()
      .optional()
      .transform((value) => value || undefined)
      .pipe(z.string().url().optional()),
    LLM_API_KEY: optionalSecret,
    LLM_MODEL: z.string().trim().min(1).default('qi-default'),
    LLM_REQUEST_TIMEOUT_MS: z.coerce.number().int().positive().default(120000),
    LLM_STATUS_TIMEOUT_MS: z.coerce.number().int().positive().default(5000),
    AI_JOB_CONCURRENCY: z.coerce.number().int().positive().default(4),
    /** secrets: remove credentials from model input; strict: also emails, card and phone numbers. */
    AI_DATA_REDACTION: z.enum(['off', 'secrets', 'strict']).default('secrets'),
    /** Monthly AI token budget per project; 0 means no limit. Projects can override it. */
    AI_PROJECT_MONTHLY_TOKEN_LIMIT: z.coerce.number().int().nonnegative().default(0),
    /** USD per million input and output tokens, for cost estimates; 0 means unknown. */
    LLM_PRICE_INPUT_PER_MTOK: z.coerce.number().nonnegative().default(0),
    LLM_PRICE_OUTPUT_PER_MTOK: z.coerce.number().nonnegative().default(0),
    LOGIN_MAX_FAILED_ATTEMPTS: z.coerce.number().int().positive().default(5),
    LOGIN_LOCKOUT_MINUTES: z.coerce.number().int().positive().default(15),
    MCP_SERVER_ENABLED: booleanString.default(true),
    /** Security testing tools stay unauthorised unless enabled with an explicit host allow-list. */
    SECURITY_TESTING_ENABLED: booleanString.default(false),
    SECURITY_TESTING_ALLOWED_HOSTS: z
      .string()
      .default('')
      .transform((value) =>
        value
          .split(',')
          .map((host) => host.trim().toLowerCase())
          .filter(Boolean),
      ),
    ZAP_API_URL: z
      .string()
      .trim()
      .optional()
      .transform((value) => value || undefined)
      .pipe(z.string().url().optional()),
    GITHUB_API_URL: z.string().url().default('https://api.github.com'),
    /** Public address of the web app, used in invitation links. Defaults to CORS_ORIGIN. */
    APP_PUBLIC_URL: z
      .string()
      .trim()
      .optional()
      .transform((value) => value || undefined)
      .pipe(z.string().url().optional()),
    /** Default lifetime of an invitation link; organisations can change it in their policies. */
    INVITATION_TTL_HOURS: z.coerce.number().int().min(1).max(720).default(72),
    /** Timeout for SMTP connection, greeting and socket inactivity. */
    SMTP_TIMEOUT_MS: z.coerce.number().int().positive().default(15000),
    PLAYWRIGHT_BROWSERS_PATH: absolutePath,
    RUN_ARTIFACTS_DIR: absolutePath,
    RUNNER_PYTHON: absolutePath,
    RUNNER_DIR: absolutePath,
    RUNNER_MAX_CONCURRENCY: z.coerce.number().int().positive(),
    RUN_TIMEOUT_SECONDS: z.coerce.number().int().positive(),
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

import { API_GLOBAL_PREFIX, AUTH_API_PATH, BRAND_NAME } from '@quality-intelligence/shared/tokens';

export const LISTEN_HOST = '0.0.0.0';
export const REQUEST_ID_HEADER = 'x-request-id';
export const REQUEST_ID_PATTERN = /^[A-Za-z0-9-]{8,64}$/;
export const JSON_LOG_FORMAT = 'json';

export const SWAGGER_PATH = `${API_GLOBAL_PREFIX}/docs`;
export const SWAGGER_TITLE = `${BRAND_NAME} API`;
export const SWAGGER_DESCRIPTION = `Backend API for ${BRAND_NAME}`;
export const SWAGGER_VERSION = '0.1.0';

export const JWT_ALGORITHM = 'HS256';
export const JWT_SECRET_MIN_LENGTH = 32;
export const BCRYPT_SALT_ROUNDS = 12;

export const ENCRYPTION_KEY_BYTES = 32;
export const ENCRYPTION_IV_BYTES = 12;
export const ENCRYPTION_ALGORITHM = 'aes-256-gcm';
export const ENCRYPTION_FORMAT_VERSION = 'v1';
export const ENCRYPTED_VALUE_SEPARATOR = ':';
export const PRISMA_UNIQUE_VIOLATION = 'P2002';
export const PROJECT_SLUG_FALLBACK = 'project';

export const AI_MAX_ATTEMPTS = 3;
export const AI_BACKOFF_BASE_MS = 1000;
export const AI_BACKOFF_MAX_MS = 8000;
export const AI_REQUEST_TIMEOUT_MS = 120 * 1000;
export const AI_TEMPERATURE = 0.2;
export const AI_RETRYABLE_STATUSES = [408, 429, 500, 502, 503, 504];
export const AI_JSON_MIME_TYPE = 'application/json';

export const AZURE_API_VERSION = '7.1';
export const AZURE_REQUEST_TIMEOUT_MS = 20 * 1000;
export const AZURE_FIELDS = {
  id: 'System.Id',
  title: 'System.Title',
  type: 'System.WorkItemType',
  description: 'System.Description',
  acceptanceCriteria: 'Microsoft.VSTS.Common.AcceptanceCriteria',
  priority: 'Microsoft.VSTS.Common.Priority',
  tags: 'System.Tags',
} as const;
export const AZURE_PRIORITY_MAP: Record<number, 'critical' | 'high' | 'medium' | 'low'> = {
  1: 'critical',
  2: 'high',
  3: 'medium',
  4: 'low',
};
export const AZURE_DEFAULT_PRIORITY = 'medium';
export const AZURE_TAG_SEPARATOR = ';';

export const REFRESH_COOKIE_PATH = AUTH_API_PATH;
export const REFRESH_TOKEN_BYTES = 48;
export const REFRESH_TOKEN_REUSE_GRACE_MS = 30 * 1000;

export const MINUTE_MS = 60 * 1000;
export const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = 24 * HOUR_MS;

export const RATE_LIMIT_TTL_MS = MINUTE_MS;

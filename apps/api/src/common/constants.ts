import { API_GLOBAL_PREFIX, AUTH_API_PATH, BRAND_NAME } from '@quality-intelligence/shared/tokens';

export const LISTEN_HOST = '0.0.0.0';

export const SWAGGER_PATH = `${API_GLOBAL_PREFIX}/docs`;
export const SWAGGER_TITLE = `${BRAND_NAME} API`;
export const SWAGGER_DESCRIPTION = `Backend API for ${BRAND_NAME}`;
export const SWAGGER_VERSION = '0.1.0';

export const JWT_ALGORITHM = 'HS256';
export const JWT_SECRET_MIN_LENGTH = 32;
export const BCRYPT_SALT_ROUNDS = 12;

export const REFRESH_COOKIE_PATH = AUTH_API_PATH;
export const REFRESH_TOKEN_BYTES = 48;
export const REFRESH_TOKEN_REUSE_GRACE_MS = 30 * 1000;

export const MINUTE_MS = 60 * 1000;
export const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = 24 * HOUR_MS;

export const RATE_LIMIT_TTL_MS = MINUTE_MS;
export const RATE_LIMIT_MAX_REQUESTS = 10;

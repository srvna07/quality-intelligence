export const API_GLOBAL_PREFIX = 'api';
export const API_DEFAULT_VERSION = '1';
export const API_BASE_PATH = `/${API_GLOBAL_PREFIX}/v${API_DEFAULT_VERSION}`;

export const AUTH_CONTROLLER_PATH = 'auth';
export const AUTH_ENDPOINTS = {
  login: 'login',
  refresh: 'refresh',
  logout: 'logout',
  me: 'me',
} as const;

export const AUTH_API_PATH = `${API_BASE_PATH}/${AUTH_CONTROLLER_PATH}`;

export const API_ROUTES = {
  auth: {
    login: `${AUTH_API_PATH}/${AUTH_ENDPOINTS.login}`,
    refresh: `${AUTH_API_PATH}/${AUTH_ENDPOINTS.refresh}`,
    logout: `${AUTH_API_PATH}/${AUTH_ENDPOINTS.logout}`,
    me: `${AUTH_API_PATH}/${AUTH_ENDPOINTS.me}`,
  },
} as const;

export const API_ERROR_MESSAGES = {
  validationFailed: 'Validation failed',
  tooManyRequests: 'Too many attempts, please try again in a minute',
} as const;

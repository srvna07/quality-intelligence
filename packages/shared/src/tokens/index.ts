export { palette, PASTEL_KEYS } from '../theme/palette';
export type { PastelKey, PastelTone } from '../theme/palette';

export const BRAND_NAME = 'Quality Intelligence';
export const UUID_PARAM_MESSAGE = 'Invalid identifier';
export const BRAND_LOGO_PATH = '/logo.png';
export const BRAND_LOCKUP_PATH = '/logo-lockup.png';
export const BRAND_MARK_PATH = '/logo-mark.png';
export const COLOR_MODE_STORAGE_KEY = 'qi.colorMode';

export * from './nav-color';

export {
  AUDIT_LOG_ROUTE,
  NAV_ACCENTS,
  NAV_CHIP_LABELS,
  NAV_ITEM_KEYS,
  NAV_ITEMS,
  NAV_LABELS,
  NAV_ROUTES,
  NAV_SECTIONS,
  REQUIREMENTS_ROUTE,
  TEST_CASES_ROUTE,
  TEST_RUNNER_ROUTE,
  TEST_SCENARIOS_ROUTE,
  TEST_SCRIPTS_ROUTE,
} from './navigation';
export type { NavChip, NavChipColor, NavItem, NavItemKey } from './navigation';

export * from './projects';
export * from './requirements';
export * from './skills';
export * from './test-design';
export * from './scripts';
export * from './runs';
export * from './roles';
export * from './audit';
export * from './dashboard';
export * from './loader';
export * from './ai-jobs';

export {
  API_BASE_PATH,
  API_DEFAULT_VERSION,
  API_ERROR_MESSAGES,
  API_GLOBAL_PREFIX,
  API_ROUTES,
  AUTH_API_PATH,
  AUTH_CONTROLLER_PATH,
  AUTH_ENDPOINTS,
} from './api';

export {
  AUTH_ERROR_MESSAGES,
  AUTH_VALIDATION_MESSAGES,
  DASHBOARD_ROUTE,
  EMAIL_MAX_LENGTH,
  HOME_ROUTE,
  LOGIN_ROUTE,
  NAME_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  REFRESH_COOKIE_NAME,
} from './auth';
export * from './users';
export * from './quality';
export * from './integrations';

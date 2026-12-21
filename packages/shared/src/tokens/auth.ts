export const HOME_ROUTE = '/';
export const LOGIN_ROUTE = '/login';
export const DASHBOARD_ROUTE = '/dashboard';

export const REFRESH_COOKIE_NAME = 'qi_refresh';

export const EMAIL_MAX_LENGTH = 254;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72;
export const NAME_MAX_LENGTH = 100;

export const AUTH_VALIDATION_MESSAGES = {
  emailRequired: 'Email is required',
  emailInvalid: 'Enter a valid email address',
  emailTooLong: `Email must be at most ${EMAIL_MAX_LENGTH} characters`,
  passwordRequired: 'Password is required',
  passwordTooShort: `Password must be at least ${PASSWORD_MIN_LENGTH} characters long`,
  passwordTooLong: `Password must be at most ${PASSWORD_MAX_LENGTH} characters`,
  nameRequired: 'Name is required',
  nameTooLong: `Name must be at most ${NAME_MAX_LENGTH} characters`,
} as const;

export const AUTH_ERROR_MESSAGES = {
  invalidCredentials: 'Invalid email or password',
  invalidSession: 'Session expired, please sign in again',
  unauthenticated: 'Authentication token is missing or invalid',
  userInactive: 'User not found or inactive',
  accountSuspended:
    'Your account is suspended or not part of an organisation. Contact your organisation administrator.',
  accountLocked:
    'Too many failed sign-ins. This account is locked for a few minutes; try again later.',
} as const;

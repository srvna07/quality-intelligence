import { API_BASE_PATH } from './api';

export const USERS_ROUTE = '/users';
export const USERS_CONTROLLER_PATH = 'users';
const USERS_API_PATH = `${API_BASE_PATH}/${USERS_CONTROLLER_PATH}`;

export const USER_API_ROUTES = {
  list: USERS_API_PATH,
  detail: (userId: string) => `${USERS_API_PATH}/${userId}`,
  resetPassword: (userId: string) => `${USERS_API_PATH}/${userId}/reset-password`,
  deactivate: (userId: string) => `${USERS_API_PATH}/${userId}/deactivate`,
  reactivate: (userId: string) => `${USERS_API_PATH}/${userId}/reactivate`,
} as const;

export const ACCOUNT_CONTROLLER_PATH = 'account';
const ACCOUNT_API_PATH = `${API_BASE_PATH}/${ACCOUNT_CONTROLLER_PATH}`;
export const ACCOUNT_API_ROUTES = {
  password: `${ACCOUNT_API_PATH}/password`,
  tokens: `${ACCOUNT_API_PATH}/tokens`,
  token: (tokenId: string) => `${ACCOUNT_API_PATH}/tokens/${tokenId}`,
} as const;

export const ACCOUNT_ROUTE = '/account';

export const API_TOKEN_PREFIX = 'qi_pat_';
export const API_TOKEN_NAME_MAX_LENGTH = 80;
export const API_TOKEN_MAX_PER_USER = 20;
export const API_TOKEN_DEFAULT_DAYS = 90;
export const API_TOKEN_MAX_DAYS = 365;

export const USER_MESSAGES = {
  notFound: 'User not found',
  emailTaken: 'A user with this email already exists',
  cannotChangeSelf: 'You cannot change your own role or deactivate your own account.',
  lastAdmin: 'At least one active admin is required.',
  currentPasswordWrong: 'Your current password is not correct.',
  passwordReused: 'Choose a password that is different from the current one.',
  tokenNotFound: 'Token not found',
  tooManyTokens: 'You have reached the maximum number of tokens. Revoke one first.',
} as const;

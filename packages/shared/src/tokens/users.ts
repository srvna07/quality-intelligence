import { API_BASE_PATH } from './api';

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
  currentPasswordWrong: 'Your current password is not correct.',
  passwordReused: 'Choose a password that is different from the current one.',
  tokenNotFound: 'Token not found',
  tooManyTokens: 'You have reached the maximum number of tokens. Revoke one first.',
} as const;

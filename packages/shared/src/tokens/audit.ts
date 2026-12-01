import { API_BASE_PATH } from './api';

export const AUDIT_CONTROLLER_PATH = 'audit-logs';
export const AUDIT_API_ROUTES = {
  list: `${API_BASE_PATH}/${AUDIT_CONTROLLER_PATH}`,
} as const;
export const AUDIT_PAGE_SIZE = 50;

export const HEALTH_PATH = 'health';
export const HEALTH_READY_PATH = 'ready';
export const HEALTH_STATUSES = ['ok', 'error'] as const;

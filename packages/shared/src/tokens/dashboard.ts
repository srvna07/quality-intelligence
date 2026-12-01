import { API_BASE_PATH } from './api';

export const DASHBOARD_CONTROLLER_PATH = 'dashboard';
export const DASHBOARD_ENDPOINTS = { summary: 'summary' } as const;
export const DASHBOARD_API_ROUTES = {
  summary: `${API_BASE_PATH}/${DASHBOARD_CONTROLLER_PATH}/${DASHBOARD_ENDPOINTS.summary}`,
} as const;

export const DASHBOARD_WINDOW_DAYS = 30;
export const DASHBOARD_RECENT_RUNS = 6;
export const DASHBOARD_FAILING_LIMIT = 6;
export const FLAKY_LOOKBACK_RUNS = 10;

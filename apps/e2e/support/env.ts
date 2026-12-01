import { resolve } from 'path';

export const E2E_WEB_PORT = 6021;
export const E2E_API_PORT = 6022;
export const E2E_WEB_URL = `http://localhost:${E2E_WEB_PORT}`;
export const E2E_API_URL = `http://localhost:${E2E_API_PORT}`;
export const HEALTH_PATH = '/health';
export const E2E_AI_DELAY_MS = 1500;

const BROWSERS_PATH = resolve(import.meta.dirname, '..', '..', '..', '.playwright-browsers');

export function useRepoBrowsers() {
  process.env.PLAYWRIGHT_BROWSERS_PATH ??= BROWSERS_PATH;
}

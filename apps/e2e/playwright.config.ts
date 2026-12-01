import { defineConfig, devices } from '@playwright/test';
import {
  E2E_AI_DELAY_MS,
  E2E_API_PORT,
  E2E_API_URL,
  E2E_WEB_PORT,
  E2E_WEB_URL,
  HEALTH_PATH,
  useRepoBrowsers,
} from './support/env';

const SERVER_TIMEOUT_MS = 180_000;
useRepoBrowsers();

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: {
    baseURL: E2E_WEB_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
  ],
  webServer: [
    {
      command:
        'pnpm --filter @quality-intelligence/api exec vite-node --config vitest.config.mts test/e2e-server.ts',
      url: `${E2E_API_URL}${HEALTH_PATH}`,
      env: {
        E2E_API_PORT: String(E2E_API_PORT),
        E2E_WEB_ORIGIN: E2E_WEB_URL,
        E2E_AI_DELAY_MS: String(E2E_AI_DELAY_MS),
      },
      timeout: SERVER_TIMEOUT_MS,
      reuseExistingServer: false,
    },
    {
      command: 'pnpm --filter @quality-intelligence/web exec vite',
      url: E2E_WEB_URL,
      env: { WEB_PORT: String(E2E_WEB_PORT), VITE_API_URL: E2E_API_URL },
      timeout: SERVER_TIMEOUT_MS,
      reuseExistingServer: false,
    },
  ],
});

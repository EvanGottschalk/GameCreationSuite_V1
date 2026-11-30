import { defineConfig, devices } from '@playwright/test';
import {
  E2E_BASE_URL,
  E2E_TEST_DIR,
  E2E_WEB_SERVER_TIMEOUT_MS,
  E2E_WORKERS,
} from './config/dev_config';

export default defineConfig({
  testDir: E2E_TEST_DIR,
  fullyParallel: true,
  workers: E2E_WORKERS,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: 'list',
  use: {
    baseURL: E2E_BASE_URL,
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  // Playwright starts the dev server for the run and shuts it down when the run ends.
  webServer: {
    command: 'npm run dev',
    url: E2E_BASE_URL,
    reuseExistingServer: false,
    timeout: E2E_WEB_SERVER_TIMEOUT_MS,
  },
});

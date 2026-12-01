import { defineConfig, devices } from '@playwright/test';
import {
  E2E_BASE_URL,
  E2E_DATABASE_URL,
  E2E_DB,
  E2E_TEST_DIR,
  E2E_WEB_SERVER_TIMEOUT_MS,
  E2E_WORKERS,
} from './config/dev_config';

// Starts the e2e database, empties and migrates it, then starts the dev server (one process tree).
const serverCommand = [
  'node scripts/e2e-server.mjs',
  E2E_DB.name,
  E2E_DB.port,
  E2E_DB.dbPort,
  E2E_DB.shadowDbPort,
].join(' ');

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
  // A safety net: stops the e2e database if it outlived its web server.
  globalTeardown: './tests/e2e/teardown.ts',
  // Playwright starts the database and the dev server for the run and stops both at the end.
  // The app uses the e2e database and the local disk (never the real R2 bucket), and gives each
  // test its own owner (tests/e2e/fixtures.ts).
  webServer: {
    command: serverCommand,
    url: E2E_BASE_URL,
    reuseExistingServer: false,
    timeout: E2E_WEB_SERVER_TIMEOUT_MS,
    env: {
      DATABASE_URL: E2E_DATABASE_URL,
      FILE_STORAGE: 'disk',
      E2E_OWNER_COOKIE: '1',
      APP_PASSWORD: '',
    },
  },
});

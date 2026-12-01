// Development and test tooling values. Used by playwright.config.ts and vitest.config.ts.

// Port the Next.js dev server listens on (Next's default). Used by playwright.config.ts webServer.
export const DEV_SERVER_PORT = 3000;

// Base URL Playwright e2e tests run against. Used by playwright.config.ts.
export const E2E_BASE_URL = `http://localhost:${DEV_SERVER_PORT}`;

// Parallel e2e workers. Capped because the game tests (Phase 7) run Phaser in two iframes at once,
// and more workers made the one dev server answer too slowly for other tests' waits.
export const E2E_WORKERS = 4;

// Max time (ms) Playwright waits for the dev server to boot. Used by playwright.config.ts.
export const E2E_WEB_SERVER_TIMEOUT_MS = 120_000;

// Corner for the Next.js dev-tools button. Bottom-left (Next's default) covers the NavRail's
// collapse button. Used by next.config.ts.
export const NEXT_DEV_INDICATOR_POSITION = 'bottom-right' as const;

// The e2e tests' own local database: a `prisma dev` server (Postgres in PGlite, no Docker or
// account needed), started before the dev server, reset every run, and stopped afterwards.
// Separate ports from `npm run db:local` (package.json), so both can run at once.
export const E2E_DB = { name: 'gcs-e2e', port: 51313, dbPort: 51314, shadowDbPort: 51315 };
export const E2E_DATABASE_URL = `postgres://postgres:postgres@localhost:${E2E_DB.dbPort}/template1?sslmode=disable`;

// Test file locations. Used by vitest.config.ts and playwright.config.ts.
export const UNIT_TEST_GLOB = 'tests/unit/**/*.test.ts';
export const E2E_TEST_DIR = 'tests/e2e';

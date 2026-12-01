import { test as base } from '@playwright/test';
import { TEST_OWNER_COOKIE } from '../../config/data_config';
import { E2E_BASE_URL } from '../../config/dev_config';

/**
 * Every test gets its own owner in the shared e2e database (the server honors the cookie only
 * with E2E_OWNER_COOKIE=1), so tests running in parallel start empty and never see each other's
 * projects. `ownerId` lets a test open a second browser as the same user.
 */
export const test = base.extend<{ ownerId: string }>({
  ownerId: async ({}, provide) => {
    await provide(crypto.randomUUID());
  },
  context: async ({ context, ownerId }, provide) => {
    await context.addCookies([{ name: TEST_OWNER_COOKIE, value: ownerId, url: E2E_BASE_URL }]);
    await provide(context);
  },
  // Playwright's standalone `request` (not the page's) sends the same owner cookie.
  request: async ({ playwright, ownerId }, provide) => {
    const request = await playwright.request.newContext({
      baseURL: E2E_BASE_URL,
      extraHTTPHeaders: { cookie: `${TEST_OWNER_COOKIE}=${ownerId}` },
    });
    await provide(request);
    await request.dispose();
  },
});

export { expect } from '@playwright/test';
export type { Page, Route } from '@playwright/test';

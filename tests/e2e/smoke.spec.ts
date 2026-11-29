import { expect, test } from '@playwright/test';
import { SITE_TITLE } from '../../config/site_metadata';
import { PLACEHOLDER_HOME } from '../../config/ui_config';

test('home page loads with the app title and heading', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(SITE_TITLE);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(PLACEHOLDER_HOME.heading);
});

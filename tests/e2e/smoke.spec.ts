import { expect, test } from '@playwright/test';
import { DEFAULT_ROUTE, NAV_ITEMS } from '../../config/routes_config';
import { SITE_NAME } from '../../config/site_metadata';
import { NAV_ATTRIBUTE, THEME_ATTRIBUTE } from '../../config/theme_config';
import { NAV_RAIL_TEXT, SECTION_TEXT, THEME_SWITCHER_TEXT } from '../../config/ui_config';

test('root redirects to the default section', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(new RegExp(`${DEFAULT_ROUTE}$`));
  await expect(page).toHaveTitle(new RegExp(SITE_NAME));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(SECTION_TEXT.workspace.title);
});

test('nav rail moves between every section and marks the active one', async ({ page }) => {
  await page.goto(DEFAULT_ROUTE);
  const nav = page.getByRole('navigation', { name: NAV_RAIL_TEXT.navLabel });
  for (const item of NAV_ITEMS) {
    const link = nav.getByRole('link', { name: item.label });
    await link.click();
    await expect(page).toHaveURL(new RegExp(`${item.href}$`));
    await expect(link).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(item.label);
  }
});

test('theme choice applies immediately and survives a reload', async ({ page }) => {
  await page.goto(DEFAULT_ROUTE);
  const html = page.locator('html');
  const switcher = page
    .getByRole('complementary')
    .getByRole('radiogroup', { name: THEME_SWITCHER_TEXT.groupLabel });

  await switcher.getByRole('radio', { name: THEME_SWITCHER_TEXT.options.light }).click();
  await expect(html).toHaveAttribute(THEME_ATTRIBUTE, 'light');
  await page.reload();
  await expect(html).toHaveAttribute(THEME_ATTRIBUTE, 'light');

  await switcher.getByRole('radio', { name: THEME_SWITCHER_TEXT.options.dark }).click();
  await expect(html).toHaveAttribute(THEME_ATTRIBUTE, 'dark');
});

test('collapsing the nav rail survives a reload', async ({ page }) => {
  await page.goto(DEFAULT_ROUTE);
  const html = page.locator('html');
  await page.getByRole('button', { name: NAV_RAIL_TEXT.collapse }).click();
  await expect(html).toHaveAttribute(NAV_ATTRIBUTE, /.+/);
  await page.reload();
  await expect(html).toHaveAttribute(NAV_ATTRIBUTE, /.+/);
  await page.getByRole('button', { name: NAV_RAIL_TEXT.expand }).click();
  await expect(html).not.toHaveAttribute(NAV_ATTRIBUTE, /.+/);
});

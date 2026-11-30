import { expect, test, type Page } from '@playwright/test';
import { ASSET_LIBRARY_TEXT, INSPECTOR_TEXT } from '../../config/assets_config';
import {
  DEVICE_PREVIEW_TEXT,
  GAME_TEXT,
  playManifestRoute,
  playRoute,
} from '../../config/game_config';
import { createProject, panel, uploadPng, usePreset } from './helpers';

// Phase 7: the project's game runs in the Device Preview with the project's own assets, once as a
// phone (mobile profile) and once in a desktop window (desktop profile).

/** Gives a library asset a category through the Inspector. */
async function categorize(page: Page, name: string, category: string) {
  await panel(page, 'assetLibrary')
    .getByRole('list', { name: ASSET_LIBRARY_TEXT.itemsLabel })
    .getByRole('listitem')
    .filter({ hasText: new RegExp(`^${name}$`) })
    .getByRole('button')
    .click();
  await panel(page, 'inspector').getByLabel(INSPECTOR_TEXT.categoryLabel).selectOption(category);
}

const projectIdOf = (page: Page) => new URL(page.url()).searchParams.get('project')!;

test('the project’s assets run in the phone and desktop views, each with its own profile', async ({
  page,
  request,
}) => {
  await createProject(page, 'Game test');
  await uploadPng(page, 'Hero.png');
  await uploadPng(page, 'Coin.png');
  await uploadPng(page, 'Concept.png'); // No category: not part of the game.
  await usePreset(page, 'review');
  await categorize(page, 'Hero', 'character');
  await categorize(page, 'Coin', 'item');

  await usePreset(page, 'playtest');
  const preview = panel(page, 'devicePreview');
  const phone = page.frameLocator('iframe[data-device="phone"]').locator('[data-play]');
  const desktop = page.frameLocator('iframe[data-device="desktop"]').locator('[data-play]');
  await expect(phone).toHaveAttribute('data-state', 'running', { timeout: 30_000 });
  await expect(desktop).toHaveAttribute('data-state', 'running', { timeout: 30_000 });
  await expect(phone).toHaveAttribute('data-profile', 'mobile');
  await expect(desktop).toHaveAttribute('data-profile', 'desktop');
  for (const frame of [phone, desktop]) {
    expect((await frame.getAttribute('data-assets'))!.split(',')).toHaveLength(2);
  }
  await expect(page.frameLocator('iframe[data-device="phone"]').locator('canvas')).toBeVisible();

  // The manifest lists the categorized images, with the profiles for a Mobile First project.
  const projectId = projectIdOf(page);
  const manifest = await (await request.get(playManifestRoute(projectId))).json();
  expect(manifest.assets.map((a: { name: string }) => a.name).sort()).toEqual(['Coin', 'Hero']);
  expect(manifest.profiles.mobile).toMatchObject({ orientation: 'portrait', controls: 'joystick' });

  // Turning the phone sideways asks to rotate back (the mobile profile is locked to portrait).
  await preview.getByRole('button', { name: DEVICE_PREVIEW_TEXT.rotate }).click();
  await expect(phone.getByRole('alert')).toHaveText(
    GAME_TEXT.rotate(GAME_TEXT.orientationWords.portrait),
  );

  // One view at a time.
  await preview.getByRole('radio', { name: DEVICE_PREVIEW_TEXT.views.desktop }).click();
  await expect(page.locator('iframe[data-device="phone"]')).toHaveCount(0);
  await expect(page.locator('iframe[data-device="desktop"]')).toHaveCount(1);
});

test('the running game picks up asset changes without reloading', async ({ page }) => {
  await createProject(page, 'Hot reload test');
  await uploadPng(page, 'Hero.png');
  await uploadPng(page, 'Crate.png');
  // The Playtest layout has the Asset Library and Inspector next to the preview.
  await usePreset(page, 'playtest');
  await categorize(page, 'Hero', 'character');
  const frame = page.frameLocator('iframe[data-device="phone"]');
  const phone = frame.locator('[data-play]');
  await expect(phone).toHaveAttribute('data-state', 'running', { timeout: 30_000 });
  await expect(phone).toHaveAttribute('data-assets', /^[^,]+$/);
  const before = await phone.getAttribute('data-revision');
  // A marker on the game's window shows the page wasn't reloaded.
  await frame.locator('body').evaluate(() => {
    (window as unknown as { marker: boolean }).marker = true;
  });

  await categorize(page, 'Crate', 'object');
  await expect(phone).not.toHaveAttribute('data-revision', before!, { timeout: 10_000 });
  await expect(phone).toHaveAttribute('data-assets', /^[^,]+,[^,]+$/);
  expect(
    await frame.locator('body').evaluate(() => (window as unknown as { marker?: boolean }).marker),
  ).toBe(true);
});

test('/play explains when a game hasn’t been built', async ({ page }) => {
  await page.goto(playRoute('not-a-project'));
  await expect(page.getByText(GAME_TEXT.noManifest)).toBeVisible();
});

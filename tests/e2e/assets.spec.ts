import { expect, test, type Page } from '@playwright/test';
import {
  ASSET_LIBRARY_TEXT,
  ASSET_TOAST_TEXT,
  FILES_ROUTE,
  INSPECTOR_TEXT,
  REFERENCE_BOARD_TEXT,
} from '../../config/assets_config';
import { BUILT_IN_PRESETS, WORKSPACE_TEXT } from '../../config/panel_config';
import { DELETE_PROJECT_TEXT, PROJECTS_TEXT } from '../../config/projects_config';
import { ROUTES } from '../../config/routes_config';
import { createProject } from './helpers';

const board = REFERENCE_BOARD_TEXT;
// A valid 1×1 PNG.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

const panel = (page: Page, id: string) => page.locator(`[data-panel="${id}"]`);

async function usePreset(page: Page, id: string) {
  const name = BUILT_IN_PRESETS.find((p) => p.id === id)!.name;
  await page
    .getByRole('button', { name: new RegExp(`^${WORKSPACE_TEXT.layoutMenuCurrent}`) })
    .click();
  await page.getByRole('menuitemradio', { name: new RegExp(`^${name}`) }).click();
}

async function addNote(page: Page, body: string, title = '') {
  await panel(page, 'referenceBoard').getByRole('button', { name: board.addNote }).first().click();
  const dialog = page.getByRole('dialog', { name: board.noteTitle });
  await dialog.getByLabel(board.noteTextLabel).fill(body);
  if (title) await dialog.getByLabel(board.noteNameLabel).fill(title);
  await dialog.getByRole('button', { name: board.saveNote }).click();
  await expect(dialog).toHaveCount(0);
}

async function uploadPng(page: Page, name: string) {
  await page
    .getByLabel(board.uploadLabel)
    .setInputFiles({ name, mimeType: 'image/png', buffer: PNG });
  await expect(page.getByText(ASSET_TOAST_TEXT.uploaded(1)).first()).toBeVisible();
}

test('board items can be added, ticked, and feed the Generation panel', async ({ page }) => {
  await createProject(page, 'Board test');
  const refBoard = panel(page, 'referenceBoard');
  await expect(refBoard.getByText(board.emptyTitle)).toBeVisible();

  // A note needs text.
  await refBoard.getByRole('button', { name: board.addNote }).first().click();
  const dialog = page.getByRole('dialog', { name: board.noteTitle });
  await dialog.getByRole('button', { name: board.saveNote }).click();
  await expect(dialog.getByText(board.noteTextRequired)).toBeVisible();
  await dialog.getByRole('button', { name: board.cancel }).click();

  await addNote(page, 'A courier who rides a hover-bike through flooded streets at night.');
  await addNote(page, 'Neon signs reflect in the water.', 'City mood');
  await uploadPng(page, 'hero-portrait.png');
  await expect(
    refBoard.getByRole('list', { name: board.itemsLabel }).getByRole('listitem'),
  ).toHaveCount(3);

  // Tick one note and the image.
  await refBoard.getByRole('checkbox', { name: board.select('City mood') }).check();
  await refBoard.getByRole('checkbox', { name: board.select('hero-portrait') }).check();
  await expect(refBoard.getByText('1 note, 1 image selected')).toBeVisible();
  await expect(panel(page, 'generation').getByText('1 note, 1 image selected')).toBeVisible();

  // The kind filter only shows notes; Select all ticks every visible item.
  await refBoard.getByRole('radio', { name: 'Notes' }).click();
  await expect(
    refBoard.getByRole('list', { name: board.itemsLabel }).getByRole('listitem'),
  ).toHaveCount(2);
  await refBoard.getByRole('button', { name: board.selectAll }).click();
  await expect(panel(page, 'generation').getByText('2 notes, 1 image selected')).toBeVisible();

  // Ticks survive a reload.
  await page.reload();
  await expect(panel(page, 'generation').getByText('2 notes, 1 image selected')).toBeVisible();
  await panel(page, 'referenceBoard').getByRole('button', { name: board.clear }).click();
  await expect(panel(page, 'generation').getByText('Nothing selected')).toBeVisible();
});

test('library filters, inspector edits, and the project cover', async ({ page }) => {
  await createProject(page, 'Library test');
  await addNote(page, 'Rusty hover-bike with a cracked headlight.', 'Bike notes');
  await uploadPng(page, 'bike.png');
  await usePreset(page, 'review');

  const library = panel(page, 'assetLibrary');
  const items = library
    .getByRole('list', { name: ASSET_LIBRARY_TEXT.itemsLabel })
    .getByRole('listitem');
  await expect(items).toHaveCount(2);
  await library.getByRole('combobox', { name: ASSET_LIBRARY_TEXT.kindLabel }).selectOption('text');
  await expect(items).toHaveCount(1);
  await library.getByRole('button', { name: ASSET_LIBRARY_TEXT.clearFilters }).click();
  await library.getByRole('searchbox').fill('cracked');
  await expect(items).toHaveCount(1);
  await library.getByRole('button', { name: ASSET_LIBRARY_TEXT.clearFilters }).click();

  // Open the image, rename it, and make it the cover.
  await items
    .filter({ hasText: /^bike$/ })
    .getByRole('button')
    .click();
  const inspector = panel(page, 'inspector');
  const name = inspector.getByLabel(INSPECTOR_TEXT.nameLabel);
  await expect(name).toHaveValue('bike');
  await name.fill('Hover-bike');
  await name.blur();
  await expect(items.filter({ hasText: /^Hover-bike$/ })).toHaveCount(1);
  await inspector.getByLabel(INSPECTOR_TEXT.tagsLabel).fill('vehicle');
  await inspector.getByLabel(INSPECTOR_TEXT.tagsLabel).press('Enter');
  await inspector.getByRole('button', { name: INSPECTOR_TEXT.cover }).click();
  await expect(panel(page, 'preview').getByRole('img', { name: 'Hover-bike' })).toBeVisible();

  // The Projects page shows the cover and the count.
  await page.goto(ROUTES.projects);
  const card = page
    .locator('li[data-project]')
    .filter({ has: page.getByRole('heading', { name: 'Library test', exact: true }) });
  await expect(card.getByText(PROJECTS_TEXT.assetCount(2))).toBeVisible();
  await expect(card.locator('img')).toHaveCount(1);
});

test('duplicating and deleting projects keeps shared files until unused', async ({
  page,
  request,
}) => {
  await createProject(page, 'Original');
  await uploadPng(page, 'shared.png');
  const src = await panel(page, 'referenceBoard').locator('img').first().getAttribute('src');
  expect(src).toContain(FILES_ROUTE);

  await page.goto(ROUTES.projects);
  const projectCard = (name: string) =>
    page
      .locator('li[data-project]')
      .filter({ has: page.getByRole('heading', { name, exact: true }) });
  const original = projectCard('Original');
  await original
    .getByRole('button', { name: PROJECTS_TEXT.moreActions('Original'), exact: true })
    .click();
  await page.getByRole('menuitem', { name: PROJECTS_TEXT.duplicate }).click();
  const copyName = PROJECTS_TEXT.duplicateName('Original');
  const copy = projectCard(copyName);
  await expect(copy.getByText(PROJECTS_TEXT.assetCount(1))).toBeVisible();

  // Delete the original: the copy still uses the file, so it stays.
  await original
    .getByRole('button', { name: PROJECTS_TEXT.moreActions('Original'), exact: true })
    .click();
  await page.getByRole('menuitem', { name: PROJECTS_TEXT.delete }).click();
  await page
    .getByRole('dialog', { name: DELETE_PROJECT_TEXT.title('Original') })
    .getByRole('button', { name: DELETE_PROJECT_TEXT.confirm })
    .click();
  await expect(copy).toHaveCount(1);
  expect((await request.get(src!)).status()).toBe(200);

  // Delete the copy: now nothing uses the file, so it's removed.
  await copy
    .getByRole('button', { name: PROJECTS_TEXT.moreActions(copyName), exact: true })
    .click();
  await page.getByRole('menuitem', { name: PROJECTS_TEXT.delete }).click();
  await page
    .getByRole('dialog', { name: DELETE_PROJECT_TEXT.title(copyName) })
    .getByRole('button', { name: DELETE_PROJECT_TEXT.confirm })
    .click();
  await expect(copy).toHaveCount(0);
  await expect.poll(async () => (await request.get(src!)).status()).toBe(404);
});

test('uploads reject unsupported files and the file route serves ranges', async ({
  page,
  request,
}) => {
  await createProject(page, 'Upload rules');
  await page.getByLabel(board.uploadLabel).setInputFiles({
    name: 'logo.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'),
  });
  await expect(page.getByText(ASSET_TOAST_TEXT.uploadFailed)).toBeVisible();

  await uploadPng(page, 'range.png');
  const src = await panel(page, 'referenceBoard').locator('img').first().getAttribute('src');
  const part = await request.get(src!, { headers: { Range: 'bytes=0-7' } });
  expect(part.status()).toBe(206);
  expect((await part.body()).length).toBe(8);
  expect(part.headers()['x-content-type-options']).toBe('nosniff');

  expect((await request.get(`${FILES_ROUTE}/../package.json`)).status()).toBe(404);
  expect((await request.get(`${FILES_ROUTE}/x/not-a-key.png`)).status()).toBe(404);
});

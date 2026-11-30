import { expect, test, type Page } from '@playwright/test';
import {
  BUILT_IN_PRESETS,
  FACTORY_DEFAULT_PRESET_ID,
  PANELS,
  PRESET_DIALOG_TEXT,
  WORKSPACE_TEXT,
} from '../../config/panel_config';
import { createProject } from './helpers';

const preset = (id: string) => BUILT_IN_PRESETS.find((p) => p.id === id)!;
const factory = preset(FACTORY_DEFAULT_PRESET_ID);
const tab = (page: Page, title: string) => page.getByRole('tab', { name: title, exact: true });
const layoutButton = (page: Page) =>
  page.getByRole('button', { name: new RegExp(`^${WORKSPACE_TEXT.layoutMenuCurrent}`) });

async function openWindowMenu(page: Page) {
  await page.getByRole('button', { name: WORKSPACE_TEXT.windowMenu, exact: true }).click();
  return page.getByRole('menu', { name: WORKSPACE_TEXT.windowMenuHint });
}

async function choosePreset(page: Page, name: string) {
  await layoutButton(page).click();
  await page.getByRole('menuitemradio', { name: new RegExp(`^${name}`) }).click();
}

test('first visit shows the default preset', async ({ page }) => {
  await createProject(page, 'Neon Drift');
  for (const step of factory.steps) await expect(tab(page, PANELS[step.panel].title)).toBeVisible();
  await expect(layoutButton(page)).toHaveText(new RegExp(factory.name));
});

test('closing a panel from the Window menu survives a reload', async ({ page }) => {
  await createProject(page, 'Neon Drift');
  const title = PANELS.preview.title;
  await expect(tab(page, title)).toBeVisible();

  const menu = await openWindowMenu(page);
  const item = menu.getByRole('menuitemcheckbox', { name: title, exact: true });
  await expect(item).toHaveAttribute('aria-checked', 'true');
  await item.click();
  await expect(item).toHaveAttribute('aria-checked', 'false');
  await page.keyboard.press('Escape');

  await expect(tab(page, title)).toHaveCount(0);
  await expect(layoutButton(page)).toContainText(WORKSPACE_TEXT.layoutModified);

  await page.reload();
  await expect(tab(page, PANELS.generation.title)).toBeVisible();
  await expect(tab(page, title)).toHaveCount(0);

  // Reset brings the preset back.
  await layoutButton(page).click();
  await page.getByRole('menuitem', { name: WORKSPACE_TEXT.reset }).click();
  await expect(tab(page, title)).toBeVisible();
  await expect(layoutButton(page)).not.toContainText(WORKSPACE_TEXT.layoutModified);
});

test('switching presets changes the panels and is remembered', async ({ page }) => {
  await createProject(page, 'Neon Drift');
  const review = preset('review');
  await choosePreset(page, review.name);
  for (const step of review.steps) await expect(tab(page, PANELS[step.panel].title)).toBeVisible();
  await expect(tab(page, PANELS.generation.title)).toHaveCount(0);

  await page.reload();
  await expect(layoutButton(page)).toHaveText(new RegExp(review.name));
  await expect(tab(page, PANELS.inspector.title)).toBeVisible();
});

test('user presets can be saved, renamed, and deleted', async ({ page }) => {
  await createProject(page, 'Neon Drift');
  await choosePreset(page, preset('minimal').name);
  await expect(tab(page, PANELS.preview.title)).toHaveCount(0);

  // Save the Minimal layout with Preview added as a new preset.
  const menu = await openWindowMenu(page);
  await menu.getByRole('menuitemcheckbox', { name: PANELS.preview.title, exact: true }).click();
  await page.keyboard.press('Escape');
  await layoutButton(page).click();
  await page.getByRole('menuitem', { name: WORKSPACE_TEXT.saveAs }).click();
  const dialog = page.getByRole('dialog', { name: PRESET_DIALOG_TEXT.saveTitle });
  await dialog.getByRole('button', { name: PRESET_DIALOG_TEXT.save }).click();
  await expect(dialog.getByText(PRESET_DIALOG_TEXT.nameRequired)).toBeVisible();
  await dialog.getByLabel(PRESET_DIALOG_TEXT.nameLabel).fill('Sprint');
  await dialog.getByRole('button', { name: PRESET_DIALOG_TEXT.save }).click();
  await expect(layoutButton(page)).toHaveText(/Sprint/);

  // Loading another preset and back restores the saved arrangement.
  await choosePreset(page, preset('review').name);
  await expect(tab(page, PANELS.generation.title)).toHaveCount(0);
  await choosePreset(page, 'Sprint');
  await expect(tab(page, PANELS.generation.title)).toBeVisible();
  await expect(tab(page, PANELS.preview.title)).toBeVisible();

  // Rename.
  await layoutButton(page).click();
  await page.getByRole('menuitem', { name: WORKSPACE_TEXT.rename }).click();
  const rename = page.getByRole('dialog', { name: PRESET_DIALOG_TEXT.renameTitle });
  await rename.getByLabel(PRESET_DIALOG_TEXT.nameLabel).fill('Boss fight');
  await rename.getByRole('button', { name: PRESET_DIALOG_TEXT.rename }).click();
  await expect(layoutButton(page)).toHaveText(/Boss fight/);

  // Delete: the layout stays, but the preset is gone from the menu.
  await layoutButton(page).click();
  await page.getByRole('menuitem', { name: WORKSPACE_TEXT.delete }).click();
  const del = page.getByRole('dialog', { name: PRESET_DIALOG_TEXT.deleteTitle('Boss fight') });
  await del.getByRole('button', { name: PRESET_DIALOG_TEXT.deleteConfirm }).click();
  await expect(tab(page, PANELS.preview.title)).toBeVisible();
  await layoutButton(page).click();
  await expect(page.getByRole('menuitemradio', { name: /Boss fight/ })).toHaveCount(0);
});

import { expect, test, type Page } from '@playwright/test';
import { APP_SETTINGS_TEXT } from '../../config/app_settings_config';
import {
  BUILT_IN_PRESETS,
  FACTORY_DEFAULT_PRESET_ID,
  PRESET_DIALOG_TEXT,
  WORKSPACE_TEXT,
} from '../../config/panel_config';
import { DEFAULT_MODELS, MODELS } from '../../config/providers_config';
import { ROUTES } from '../../config/routes_config';
import { ACCENT_ATTRIBUTE, DENSITY_ATTRIBUTE, THEME_ATTRIBUTE } from '../../config/theme_config';
import { THEME_SWITCHER_TEXT } from '../../config/ui_config';
import { createProject } from './helpers';

const factoryName = BUILT_IN_PRESETS.find((p) => p.id === FACTORY_DEFAULT_PRESET_ID)!.name;

const text = APP_SETTINGS_TEXT;
const section = (page: Page, id: keyof typeof text.sections) =>
  page.getByRole('tab', { name: text.sections[id], exact: true }).click();
const layoutButton = (page: Page) =>
  page.getByRole('button', { name: new RegExp(`^${WORKSPACE_TEXT.layoutMenuCurrent}`) });

test('appearance settings apply right away and survive a reload', async ({ page }) => {
  await page.goto(ROUTES.settings);
  const html = page.locator('html');
  const accent = page.getByRole('radiogroup', { name: text.appearance.accentGroupLabel });
  const density = page.getByRole('radiogroup', { name: text.appearance.densityGroupLabel });

  await accent.getByRole('radio', { name: text.appearance.accentOptions.vivid }).click();
  await density.getByRole('radio', { name: text.appearance.densityOptions.compact }).click();
  await page
    .getByRole('main')
    .getByRole('radio', { name: THEME_SWITCHER_TEXT.options.light })
    .click();
  await expect(html).toHaveAttribute(ACCENT_ATTRIBUTE, 'vivid');
  await expect(html).toHaveAttribute(DENSITY_ATTRIBUTE, 'compact');
  await expect(html).toHaveAttribute(THEME_ATTRIBUTE, 'light');

  await page.reload();
  await expect(html).toHaveAttribute(ACCENT_ATTRIBUTE, 'vivid');
  await expect(html).toHaveAttribute(DENSITY_ATTRIBUTE, 'compact');
  await expect(
    accent.getByRole('radio', { name: text.appearance.accentOptions.vivid }),
  ).toHaveAttribute('aria-checked', 'true');

  // Compact density really tightens the layout.
  // The section header (inside <main>, so it has no banner role).
  const header = page.locator('main header').first();
  const compactHeight = (await header.boundingBox())!.height;
  await density.getByRole('radio', { name: text.appearance.densityOptions.comfortable }).click();
  await expect
    .poll(async () => (await header.boundingBox())!.height)
    .toBeGreaterThan(compactHeight);

  // Storage → Reset app settings restores the defaults.
  await section(page, 'storage');
  await page.getByRole('button', { name: text.storage.resetSettingsConfirm }).click();
  const dialog = page.getByRole('dialog', { name: text.storage.resetSettingsTitle });
  await dialog.getByRole('button', { name: text.storage.resetSettingsConfirm }).click();
  await expect(html).toHaveAttribute(ACCENT_ATTRIBUTE, 'standard');
});

test('sections open from the URL and the Workspace Layout menu', async ({ page }) => {
  await createProject(page, 'Settings link');
  await layoutButton(page).click();
  await page.getByRole('menuitem', { name: WORKSPACE_TEXT.manage }).click();
  await expect(page).toHaveURL(/\/settings\?section=workspace$/);
  await expect(page.getByRole('tab', { name: text.sections.workspace })).toHaveAttribute(
    'aria-selected',
    'true',
  );

  await section(page, 'about');
  await expect(page).toHaveURL(/section=about$/);
  await page.reload();
  await expect(page.getByText(text.about.versionLabel)).toBeVisible();
});

test('saved layouts can be renamed, made default, and deleted from Settings', async ({ page }) => {
  await createProject(page, 'Layouts');
  await layoutButton(page).click();
  await page.getByRole('menuitem', { name: WORKSPACE_TEXT.saveAs }).click();
  const save = page.getByRole('dialog', { name: PRESET_DIALOG_TEXT.saveTitle });
  await save.getByLabel(PRESET_DIALOG_TEXT.nameLabel).fill('Sprint');
  await save.getByRole('button', { name: PRESET_DIALOG_TEXT.save }).click();

  await page.goto(`${ROUTES.settings}?section=workspace`);
  const mine = page.getByRole('list', { name: WORKSPACE_TEXT.userGroup });
  await expect(mine.getByText('Sprint', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: text.workspace.rename('Sprint') }).click();
  const rename = page.getByRole('dialog', { name: PRESET_DIALOG_TEXT.renameTitle });
  await rename.getByLabel(PRESET_DIALOG_TEXT.nameLabel).fill('Boss fight');
  await rename.getByRole('button', { name: PRESET_DIALOG_TEXT.rename }).click();
  await expect(mine.getByText('Boss fight', { exact: true })).toBeVisible();

  const select = page.getByLabel(text.workspace.defaultLabel);
  await select.selectOption({ label: 'Boss fight' });
  await page.reload();
  await expect(select.locator('option:checked')).toHaveText('Boss fight');

  // Deleting the default preset falls back to the built-in default.
  await page.getByRole('button', { name: text.workspace.delete('Boss fight') }).click();
  const del = page.getByRole('dialog', { name: PRESET_DIALOG_TEXT.deleteTitle('Boss fight') });
  await del.getByRole('button', { name: PRESET_DIALOG_TEXT.deleteConfirm }).click();
  await expect(page.getByText(text.workspace.noUserPresets)).toBeVisible();
  await expect(select.locator('option:checked')).toHaveText(factoryName);
});

test('AI providers shows key status and saves default models', async ({ page }) => {
  await page.goto(`${ROUTES.settings}?section=providers`);
  for (const name of ['fal.ai', 'Cloudflare Workers AI']) {
    await expect(page.getByRole('listitem', { name }).getByRole('status')).toHaveText(
      new RegExp(`${text.providers.keyFound}|${text.providers.keyMissing}`),
    );
  }

  const label = text.providers.modelLabel('Image');
  const picker = page.getByLabel(label);
  await expect(picker).toHaveValue(DEFAULT_MODELS.image!);
  // Models are grouped by provider; a Cloudflare model can be the default.
  await expect(picker.locator('optgroup')).toHaveCount(2);
  const other = MODELS.find((m) => m.outputTypes.includes('image') && m.provider === 'cloudflare')!;
  await picker.selectOption(other.id);
  await page.reload();
  await expect(page.getByLabel(label)).toHaveValue(other.id);
});

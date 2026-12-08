import { expect, type Page } from '@playwright/test';
import { ASSET_TOAST_TEXT, REFERENCE_BOARD_TEXT } from '../../config/assets_config';
import { E2E_BULK_UPLOAD_TIMEOUT_MS } from '../../config/dev_config';
import { PLATFORM_FOCUSES } from '../../config/game_platform_config';
import { BUILT_IN_PRESETS, WORKSPACE_TEXT } from '../../config/panel_config';
import { CREATE_PROJECT_TEXT, PROJECTS_TEXT } from '../../config/projects_config';
import { ROUTES } from '../../config/routes_config';
import { TOAST } from '../../config/ui_config';

const board = REFERENCE_BOARD_TEXT;

// A valid 1×1 PNG.
export const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

/** A Workspace panel's content, by panel type id. */
export const panel = (page: Page, id: string) => page.locator(`[data-panel="${id}"]`);

/** Switches the Workspace to a built-in layout preset. */
export async function usePreset(page: Page, id: string) {
  const name = BUILT_IN_PRESETS.find((p) => p.id === id)!.name;
  await page
    .getByRole('button', { name: new RegExp(`^${WORKSPACE_TEXT.layoutMenuCurrent}`) })
    .click();
  await page.getByRole('menuitemradio', { name: new RegExp(`^${name}`) }).click();
}

/** Adds a note on the Reference Board. */
export async function addNote(page: Page, body: string, title = '') {
  await panel(page, 'referenceBoard').getByRole('button', { name: board.addNote }).first().click();
  const dialog = page.getByRole('dialog', { name: board.noteTitle });
  await dialog.getByLabel(board.noteTextLabel).fill(body);
  if (title) await dialog.getByLabel(board.noteNameLabel).fill(title);
  await dialog.getByRole('button', { name: board.saveNote }).click();
  await expect(dialog).toHaveCount(0);
}

/** Uploads a tiny PNG to the Reference Board. */
export async function uploadPng(page: Page, name: string) {
  await page
    .getByLabel(board.uploadLabel)
    .setInputFiles({ name, mimeType: 'image/png', buffer: PNG });
  await expect(page.getByText(ASSET_TOAST_TEXT.uploaded(1)).first()).toBeVisible({
    timeout: E2E_BULK_UPLOAD_TIMEOUT_MS,
  });
}

/**
 * Closes every notification. Deletes wait for their Undo toast to close (Phase 10), so this makes
 * them happen now. Pass `deleteRoute` to also wait for that delete request to finish.
 */
export async function closeToasts(page: Page, deleteRoute?: RegExp) {
  const done = deleteRoute
    ? page.waitForResponse(
        (r) =>
          deleteRoute.test(new URL(r.url()).pathname) &&
          ['DELETE', 'POST'].includes(r.request().method()),
      )
    : null;
  const buttons = page.getByRole('button', { name: TOAST.dismiss });
  while ((await buttons.count()) > 0) await buttons.first().click();
  await done;
}

export const focusLabel = (id: 'mobile_first' | 'web_first') =>
  PLATFORM_FOCUSES.find((f) => f.id === id)!.label;

/** Creates a project through the UI. Ends on the project's Workspace. */
export async function createProject(
  page: Page,
  name: string,
  focus: 'mobile_first' | 'web_first' = 'mobile_first',
) {
  await page.goto(ROUTES.projects);
  // The section header's button comes first (the empty state may show a second one).
  await page.getByRole('button', { name: PROJECTS_TEXT.newProject }).first().click();
  const dialog = page.getByRole('dialog', { name: CREATE_PROJECT_TEXT.title });
  await dialog.getByLabel(CREATE_PROJECT_TEXT.nameLabel).fill(name);
  await dialog.getByText(focusLabel(focus), { exact: true }).click();
  await dialog.getByRole('button', { name: CREATE_PROJECT_TEXT.submit }).click();
  await expect(page).toHaveURL(/\/workspace\?project=/);
}

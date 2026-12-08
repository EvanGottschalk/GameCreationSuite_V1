import { expect, test } from './fixtures';
import { DELETE_ASSET_TEXT, REFERENCE_BOARD_TEXT } from '../../config/assets_config';
import { DATA_ERRORS } from '../../config/data_config';
import { COMPACT_DEFAULT_PANEL, PANELS, WORKSPACE_TEXT } from '../../config/panel_config';
import { PROJECTS_TEXT } from '../../config/projects_config';
import { ROUTES } from '../../config/routes_config';
import { LOAD_ERROR_TEXT, NAV_RAIL_TEXT, SHELL_TEXT, UNDO_TEXT } from '../../config/ui_config';
import { closeToasts, createProject, panel, uploadPng } from './helpers';

// Phase 10: small screens, keyboard navigation, load errors, and Undo.

const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };

test('small screens show one panel at a time and a bottom nav bar', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await createProject(page, 'Pocket project');

  // No dock: a tab strip picks the one panel shown, starting with Generation.
  const tabs = page.getByRole('tablist', { name: WORKSPACE_TEXT.compactTabsLabel });
  await expect(tabs).toBeVisible();
  await expect(page.locator('.dv-groupview')).toHaveCount(0);
  await expect(
    tabs.getByRole('tab', { name: PANELS[COMPACT_DEFAULT_PANEL].title }),
  ).toHaveAttribute('aria-selected', 'true');
  await expect(panel(page, 'generation')).toBeVisible();

  // Arrow keys move between panels, like any tab list.
  await tabs.getByRole('tab', { name: PANELS.generation.title }).focus();
  await page.keyboard.press('ArrowLeft');
  await expect(tabs.getByRole('tab', { name: PANELS.referenceBoard.title })).toBeFocused();
  await expect(panel(page, 'referenceBoard')).toBeVisible();
  await expect(panel(page, 'generation')).toHaveCount(0);
  // The panels work as in the dock.
  await uploadPng(page, 'Pocket.png');
  await expect(
    panel(page, 'referenceBoard').getByRole('checkbox', {
      name: REFERENCE_BOARD_TEXT.select('Pocket'),
      exact: true,
    }),
  ).toBeVisible();

  // The nav is a bar along the bottom with labels; the layout menus are for the dock only.
  const nav = page.getByRole('navigation', { name: NAV_RAIL_TEXT.navLabel });
  const box = (await nav.boundingBox())!;
  expect(box.y + box.height).toBeGreaterThan(PHONE.height - 100);
  await expect(nav.getByRole('link', { name: 'Projects' }).getByText('Projects')).toBeVisible();
  await expect(
    page.getByRole('button', { name: new RegExp(`^${WORKSPACE_TEXT.layoutMenuCurrent}`) }),
  ).toHaveCount(0);

  // Widening the window brings the dock back; narrowing it again remembers the panel.
  await page.setViewportSize(DESKTOP);
  await expect(page.locator('.dv-groupview').first()).toBeVisible();
  await expect(tabs).toHaveCount(0);
  await page.setViewportSize(PHONE);
  await expect(tabs.getByRole('tab', { name: PANELS.referenceBoard.title })).toHaveAttribute(
    'aria-selected',
    'true',
  );
});

test('keyboard: skip link, and F6 moves between the nav, header, and panel groups', async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP);
  await createProject(page, 'Keyboard project');
  await expect(page.locator('.dv-groupview').first()).toBeVisible();
  const groups = await page.locator('.dv-groupview').count();

  // The first Tab stop is a skip link, shown when focused, that moves focus to the content.
  await page.reload();
  await expect(page.locator('.dv-groupview').first()).toBeVisible();
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: SHELL_TEXT.skipToContent });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();

  // F6 from the nav: the header, then each panel group's tab, then back to the nav.
  await page
    .getByRole('navigation', { name: NAV_RAIL_TEXT.navLabel })
    .getByRole('link', { name: 'Workspace' })
    .focus();
  await page.keyboard.press('F6');
  await expect(page.locator('header').locator(':focus')).toHaveCount(1);
  const visited = new Set<string>();
  for (let i = 0; i < groups; i++) {
    await page.keyboard.press('F6');
    const focused = page.locator(':focus');
    await expect(focused).toHaveAttribute('role', 'tab');
    visited.add((await focused.textContent()) ?? '');
  }
  expect(visited.size).toBe(groups);
  await page.keyboard.press('F6');
  await expect(page.getByRole('link', { name: 'Workspace' })).toBeFocused();
  // Shift+F6 goes back the other way.
  await page.keyboard.press('Shift+F6');
  await expect(page.locator(':focus')).toHaveAttribute('role', 'tab');
});

test('when the server can’t be reached, pages say so and can try again', async ({ page }) => {
  await page.route('**/api/projects', (route) => route.abort('internetdisconnected'));
  await page.goto(ROUTES.projects);
  const alert = page.getByRole('alert').filter({ hasText: LOAD_ERROR_TEXT.title });
  await expect(alert).toBeVisible();
  await expect(alert).toContainText(DATA_ERRORS.network);

  await page.unroute('**/api/projects');
  await alert.getByRole('button', { name: LOAD_ERROR_TEXT.retry }).click();
  await expect(page.getByText(PROJECTS_TEXT.emptyTitle)).toBeVisible();
  await expect(alert).toHaveCount(0);
});

test('deleting an asset can be undone, and is final once the toast closes', async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await createProject(page, 'Undo project');
  await uploadPng(page, 'Keep me.png');
  const board = panel(page, 'referenceBoard');
  const card = board.getByRole('checkbox', {
    name: REFERENCE_BOARD_TEXT.select('Keep me'),
    exact: true,
  });

  const deleteIt = async () => {
    await board.getByRole('button', { name: REFERENCE_BOARD_TEXT.actions('Keep me') }).click();
    await page.getByRole('menuitem', { name: REFERENCE_BOARD_TEXT.delete }).click();
    await page
      .getByRole('dialog', { name: DELETE_ASSET_TEXT.title('Keep me') })
      .getByRole('button', { name: DELETE_ASSET_TEXT.confirm })
      .click();
    await expect(card).toHaveCount(0);
  };

  await deleteIt();
  await page.getByRole('button', { name: UNDO_TEXT.undo, exact: true }).click();
  await expect(card).toBeVisible();
  // Undo means nothing was deleted: it's still there after a reload.
  await page.reload();
  await expect(card).toBeVisible();

  await deleteIt();
  await closeToasts(page, /^\/api\/assets\/delete$/);
  await page.reload();
  await expect(board.getByText(REFERENCE_BOARD_TEXT.emptyTitle)).toBeVisible();
});

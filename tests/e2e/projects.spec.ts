import { expect, test, type Page } from './fixtures';
import { GAME_TYPES } from '../../config/game_platform_config';
import { PANELS } from '../../config/panel_config';
import {
  CREATE_PROJECT_TEXT,
  DELETE_PROJECT_TEXT,
  PROJECT_SETTINGS_TEXT,
  PROJECTS_TEXT,
  WORKSPACE_PROJECT_TEXT,
} from '../../config/projects_config';
import { projectRoutes, ROUTES } from '../../config/routes_config';
import { UNDO_TEXT } from '../../config/ui_config';
import { closeToasts, createProject, focusLabel } from './helpers';

const projectList = (page: Page) => page.getByRole('list', { name: PROJECTS_TEXT.listLabel });
const card = (page: Page, name: string) =>
  projectList(page)
    .getByRole('listitem')
    .filter({ has: page.getByRole('heading', { name, exact: true }) });

async function cardAction(page: Page, name: string, action: string) {
  await page.getByRole('button', { name: PROJECTS_TEXT.moreActions(name), exact: true }).click();
  await page.getByRole('menuitem', { name: action }).click();
}

test('creating a project requires a name and platform focus, then opens it', async ({ page }) => {
  await page.goto(ROUTES.projects);
  await expect(page.getByRole('heading', { name: PROJECTS_TEXT.emptyTitle })).toBeVisible();

  await page.getByRole('button', { name: PROJECTS_TEXT.newProject }).first().click();
  const dialog = page.getByRole('dialog', { name: CREATE_PROJECT_TEXT.title });
  await dialog.getByRole('button', { name: CREATE_PROJECT_TEXT.submit }).click();
  await expect(dialog.getByText(CREATE_PROJECT_TEXT.nameRequired)).toBeVisible();
  await expect(dialog.getByText(CREATE_PROJECT_TEXT.platformRequired)).toBeVisible();

  // 3D is listed but can't be chosen yet.
  await expect(dialog.getByRole('radio', { name: /^3D/ })).toBeDisabled();

  await dialog.getByLabel(CREATE_PROJECT_TEXT.nameLabel).fill('Neon Drift');
  await dialog.getByText(focusLabel('web_first'), { exact: true }).click();
  const tags = dialog.getByLabel(CREATE_PROJECT_TEXT.tagsLabel);
  await tags.fill('racing');
  await tags.press('Enter');
  await dialog.getByRole('button', { name: CREATE_PROJECT_TEXT.submit }).click();

  await expect(page).toHaveURL(/\/workspace\?project=/);
  await expect(page.getByRole('button', { name: 'Neon Drift' })).toBeVisible();
  await expect(page.getByRole('tab', { name: PANELS.generation.title, exact: true })).toBeVisible();

  await page.goto(ROUTES.projects);
  const neon = card(page, 'Neon Drift');
  await expect(neon).toContainText('racing');
  // Cards show neither the platform nor the game type, and have no separate Edit button.
  await expect(neon).not.toContainText(focusLabel('web_first'));
  await expect(neon).not.toContainText(GAME_TYPES[0].label);
  await expect(neon.getByRole('link')).toHaveCount(1);

  // The ⋯ menu opens its menu, not the project.
  await neon.getByRole('button', { name: PROJECTS_TEXT.moreActions('Neon Drift') }).click();
  await expect(page.getByRole('menuitem', { name: PROJECTS_TEXT.settings })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(new RegExp(`${ROUTES.projects}$`));

  // A click anywhere on the card (here, its bottom-left corner, by the asset count) opens it.
  const box = await neon.boundingBox();
  await neon.click({ position: { x: 16, y: (box?.height ?? 0) - 16 } });
  await expect(page).toHaveURL(/\/workspace\?project=/);
  await expect(page.getByRole('button', { name: 'Neon Drift' })).toBeVisible();

  // So does Enter on its link, in list view too.
  await page.goto(ROUTES.projects);
  await page.getByRole('button', { name: PROJECTS_TEXT.listView }).click();
  await card(page, 'Neon Drift').getByRole('link', { name: 'Neon Drift' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/workspace\?project=/);
});

test('projects can be searched, duplicated, archived, and deleted', async ({ page }) => {
  await createProject(page, 'Neon Drift');
  await createProject(page, 'Cave Crawler', 'web_first');
  await page.goto(ROUTES.projects);
  await expect(projectList(page).getByRole('listitem')).toHaveCount(2);

  await page.getByRole('searchbox', { name: PROJECTS_TEXT.searchLabel }).fill('cave');
  await expect(projectList(page).getByRole('listitem')).toHaveCount(1);
  await page.getByRole('searchbox', { name: PROJECTS_TEXT.searchLabel }).fill('');

  await cardAction(page, 'Neon Drift', PROJECTS_TEXT.duplicate);
  await expect(card(page, PROJECTS_TEXT.duplicateName('Neon Drift'))).toBeVisible();

  await cardAction(page, 'Cave Crawler', PROJECTS_TEXT.archive);
  await expect(card(page, 'Cave Crawler')).toHaveCount(0);
  await page.getByLabel(PROJECTS_TEXT.showArchived).check();
  await expect(card(page, 'Cave Crawler')).toContainText(PROJECTS_TEXT.archivedBadge);

  await page.getByRole('button', { name: PROJECTS_TEXT.listView }).click();
  await cardAction(page, 'Neon Drift', PROJECTS_TEXT.delete);
  const confirm = page.getByRole('dialog', { name: DELETE_PROJECT_TEXT.title('Neon Drift') });
  await confirm.getByRole('button', { name: DELETE_PROJECT_TEXT.confirm }).click();
  await expect(card(page, 'Neon Drift')).toHaveCount(0);
  // Undo brings it back; deleting again and closing the toast makes it final.
  await page.getByRole('button', { name: UNDO_TEXT.undo, exact: true }).click();
  await expect(card(page, 'Neon Drift')).toBeVisible();
  await cardAction(page, 'Neon Drift', PROJECTS_TEXT.delete);
  await confirm.getByRole('button', { name: DELETE_PROJECT_TEXT.confirm }).click();
  await expect(card(page, 'Neon Drift')).toHaveCount(0);
  await closeToasts(page, /^\/api\/projects\//);

  await page.reload();
  await expect(projectList(page).getByRole('listitem')).toHaveCount(1);
});

test('project settings save and survive a reload', async ({ page }) => {
  await createProject(page, 'Neon Drift');
  await page.getByRole('link', { name: WORKSPACE_PROJECT_TEXT.projectSettings }).click();
  await expect(page.getByRole('heading', { name: 'Neon Drift' })).toBeVisible();

  // General
  await page.getByLabel(CREATE_PROJECT_TEXT.nameLabel).fill('Neon Drift DX');
  await expect(page.getByRole('region', { name: PROJECT_SETTINGS_TEXT.unsaved })).toBeVisible();

  // Categories: override a description and add a custom category.
  const cat = PROJECT_SETTINGS_TEXT.categories;
  await page.getByRole('tab', { name: PROJECT_SETTINGS_TEXT.tabs.categories }).click();
  await page.getByLabel(cat.descriptionFor('Item')).fill('Pixel-art pickups only.');
  const add = page
    .locator('div')
    .filter({ has: page.getByRole('heading', { name: cat.addHeading }) })
    .last();
  await add.getByLabel(cat.labelLabel).fill('Vehicle');
  await add.getByLabel(cat.aiLabel).fill('Cars, bikes, and hover-boards.');
  await add.getByRole('button', { name: cat.add }).click();

  // Generation: the new category can be the default.
  await page.getByRole('tab', { name: PROJECT_SETTINGS_TEXT.tabs.generation }).click();
  await page
    .getByLabel(PROJECT_SETTINGS_TEXT.generation.defaultCategoryLabel)
    .selectOption({ label: 'Vehicle' });

  // Platforms
  await page.getByRole('tab', { name: PROJECT_SETTINGS_TEXT.tabs.platforms }).click();
  await page.getByText(focusLabel('web_first'), { exact: true }).click();

  await page.getByRole('button', { name: PROJECT_SETTINGS_TEXT.save }).click();
  await expect(page.getByRole('region', { name: PROJECT_SETTINGS_TEXT.unsaved })).toHaveCount(0);

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Neon Drift DX' })).toBeVisible();
  await page.getByRole('tab', { name: PROJECT_SETTINGS_TEXT.tabs.categories }).click();
  await expect(page.getByLabel(cat.descriptionFor('Item'))).toHaveValue('Pixel-art pickups only.');
  await page.getByRole('tab', { name: PROJECT_SETTINGS_TEXT.tabs.generation }).click();
  await expect(page.getByLabel(PROJECT_SETTINGS_TEXT.generation.defaultCategoryLabel)).toHaveValue(
    /^custom-/,
  );
  await page.getByRole('tab', { name: PROJECT_SETTINGS_TEXT.tabs.platforms }).click();
  await expect(
    page.getByRole('radio', { name: new RegExp(`^${focusLabel('web_first')}`) }),
  ).toBeChecked();
});

test('the workspace remembers and switches projects', async ({ page }) => {
  await page.goto(ROUTES.workspace);
  await expect(
    page.getByRole('heading', { name: WORKSPACE_PROJECT_TEXT.emptyTitle }),
  ).toBeVisible();

  await createProject(page, 'Neon Drift');
  await createProject(page, 'Cave Crawler');

  // Without a link, the Workspace opens the last project.
  await page.goto(ROUTES.workspace);
  await expect(page.getByRole('button', { name: 'Cave Crawler' })).toBeVisible();
  await expect(page).toHaveURL(/\?project=/);

  await page.getByRole('button', { name: 'Cave Crawler' }).click();
  await page.getByRole('menuitemradio', { name: 'Neon Drift' }).click();
  await expect(page.getByRole('button', { name: 'Neon Drift' })).toBeVisible();

  await page.goto(projectRoutes.workspace('does-not-exist'));
  await expect(
    page.getByRole('heading', { name: WORKSPACE_PROJECT_TEXT.notFoundTitle }),
  ).toBeVisible();
});

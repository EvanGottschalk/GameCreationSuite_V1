import { expect, type Page } from '@playwright/test';
import { PLATFORM_FOCUSES } from '../../config/game_platform_config';
import { CREATE_PROJECT_TEXT, PROJECTS_TEXT } from '../../config/projects_config';
import { ROUTES } from '../../config/routes_config';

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

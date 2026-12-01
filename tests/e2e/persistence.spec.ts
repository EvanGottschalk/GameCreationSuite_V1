import { BUILT_IN_PRESETS, WORKSPACE_TEXT } from '../../config/panel_config';
import { ROUTES } from '../../config/routes_config';
import { TEST_OWNER_COOKIE } from '../../config/data_config';
import { E2E_BASE_URL } from '../../config/dev_config';
import { expect, test } from './fixtures';
import { addNote, createProject, panel, usePreset } from './helpers';

// Phase 9 "done when": data is saved on the server, so a second browser (an empty context, the
// same user) sees the same projects, assets, and layout.
test('a second browser sees the same projects, assets, and layout', async ({
  page,
  browser,
  ownerId,
}) => {
  await createProject(page, 'Shared project');
  await addNote(page, 'Saved on the server, not in this browser.', 'Server note');
  await usePreset(page, 'review');
  const review = BUILT_IN_PRESETS.find((p) => p.id === 'review')!.name;
  const layoutButton = (p: typeof page) =>
    p.getByRole('button', { name: new RegExp(`^${WORKSPACE_TEXT.layoutMenuCurrent}`) });
  await expect(layoutButton(page)).toContainText(review);
  // Layout changes are saved shortly after they happen; leaving the page sends them right away.
  await page.goto(ROUTES.projects);

  const other = await browser.newContext();
  await other.addCookies([{ name: TEST_OWNER_COOKIE, value: ownerId, url: E2E_BASE_URL }]);
  const second = await other.newPage();
  await second.goto(ROUTES.projects);
  await second.getByRole('link', { name: /Shared project/ }).click();
  await expect(panel(second, 'assetLibrary').getByText('Server note')).toBeVisible();
  await expect(layoutButton(second)).toContainText(review);
  await other.close();
});

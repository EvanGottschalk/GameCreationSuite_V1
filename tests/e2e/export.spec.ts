import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { expect, test, type Page } from '@playwright/test';
import { unzipSync } from 'fflate';
import { ASSET_LIBRARY_TEXT, INSPECTOR_TEXT } from '../../config/assets_config';
import { BUNDLE_FILES, CAPACITOR, EXPORT_TEXT } from '../../config/export_config';
import { projectRoutes } from '../../config/routes_config';
import { PROJECT_SETTINGS_TEXT } from '../../config/projects_config';
// Renamed so the React hooks lint rule doesn't mistake this test helper for a hook.
import { createProject, panel, uploadPng, usePreset as switchPreset } from './helpers';

// Phase 8: a Web First project exports an installable PWA (served from a folder, checked by Chrome's
// own installability check), and a Mobile First project exports a Capacitor project.

const TYPES: Record<string, string> = {
  html: 'text/html',
  js: 'text/javascript',
  json: 'application/json',
  webmanifest: 'application/manifest+json',
  png: 'image/png',
};

/** Serves unzipped files (path → bytes) on localhost, which browsers treat as secure. */
async function serve(files: Record<string, Uint8Array>): Promise<{ server: Server; url: string }> {
  const server = createServer((req, res) => {
    let path = decodeURIComponent((req.url ?? '/').split('?')[0]).slice(1);
    if (!path) path = BUNDLE_FILES.html;
    const data = files[path];
    if (!data) return void res.writeHead(404).end();
    const type = TYPES[path.split('.').pop()!] ?? 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': type });
    res.end(data);
  });
  await new Promise<void>((resolve) => server.listen(0, 'localhost', resolve));
  return { server, url: `http://localhost:${(server.address() as AddressInfo).port}/` };
}

/** Downloads an export and returns its files, without the top folder. */
async function download(page: Page, button: string): Promise<Record<string, Uint8Array>> {
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: button }).click();
  const file = await (await pending).path();
  const entries = unzipSync(new Uint8Array(readFileSync(file)));
  return Object.fromEntries(
    Object.entries(entries)
      .filter(([p]) => !p.endsWith('/'))
      .map(([p, data]) => [p.slice(p.indexOf('/') + 1), data]),
  );
}

async function gameWithIcon(page: Page, name: string, focus: 'mobile_first' | 'web_first') {
  await createProject(page, name, focus);
  await uploadPng(page, 'Hero.png');
  await switchPreset(page, 'review');
  await panel(page, 'assetLibrary')
    .getByRole('list', { name: ASSET_LIBRARY_TEXT.itemsLabel })
    .getByRole('listitem')
    .filter({ hasText: /^Hero$/ })
    .getByRole('button')
    .click();
  await panel(page, 'inspector').getByLabel(INSPECTOR_TEXT.categoryLabel).selectOption('character');
  const projectId = new URL(page.url()).searchParams.get('project')!;
  await page.goto(projectRoutes.settings(projectId, 'export'));
  await expect(page.getByRole('tab', { name: PROJECT_SETTINGS_TEXT.tabs.export })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await page.getByLabel(EXPORT_TEXT.iconLabel).selectOption({ label: 'Hero' });
}

test('a Web First project exports an installable PWA that runs offline', async ({
  page,
  browser,
}) => {
  await gameWithIcon(page, 'Pwa Test', 'web_first');
  // The checklist follows the page: the web install icon is now ready.
  await expect(page.locator('[data-target="web"] [data-check="icon"]')).toHaveAttribute(
    'data-status',
    'pass',
  );
  const files = await download(page, EXPORT_TEXT.downloadWeb);
  const { html, runtime, webManifest, serviceWorker } = BUNDLE_FILES;
  for (const f of [html, runtime, webManifest, serviceWorker]) expect(files[f], f).toBeDefined();

  const { server, url } = await serve(files);
  try {
    const context = await browser.newContext();
    const game = await context.newPage();
    const running = () =>
      expect(game.locator('#game')).toHaveAttribute('data-state', 'running', { timeout: 30_000 });
    await game.goto(url);
    await running();
    await expect(game.locator('#game')).toHaveAttribute('data-assets', /.+/);
    await game.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));

    // Chrome's own installability check.
    const cdp = await context.newCDPSession(game);
    const manifest = await cdp.send('Page.getAppManifest');
    expect(manifest.errors).toEqual([]);
    await expect
      .poll(async () => (await cdp.send('Page.getInstallabilityErrors')).installabilityErrors, {
        timeout: 15_000,
      })
      .toEqual([]);

    // Offline, the cached game still loads.
    await game.reload();
    await context.setOffline(true);
    await game.reload();
    await running();
    await context.close();
  } finally {
    server.close();
  }
});

test('a Mobile First project exports a Capacitor project', async ({ page }) => {
  await gameWithIcon(page, 'Native Test', 'mobile_first');
  const files = await download(page, EXPORT_TEXT.downloadNative);
  const pkg = JSON.parse(new TextDecoder().decode(files['package.json']));
  expect(pkg.scripts['setup:ios']).toContain('npx cap add ios');
  const config = JSON.parse(new TextDecoder().decode(files['capacitor.config.json']));
  expect(config).toMatchObject({ appId: 'com.example.nativetest', webDir: CAPACITOR.webDir });
  expect(files[`${CAPACITOR.webDir}/${BUNDLE_FILES.runtime}`].length).toBeGreaterThan(100_000);
  expect(files[`${CAPACITOR.assetsDir}/${CAPACITOR.iconFile}`]).toBeDefined();
  // The checklist flags what the stores still need.
  await expect(page.locator('[data-target="ios"] [data-check="privacy"]')).toHaveAttribute(
    'data-status',
    'fail',
  );
});

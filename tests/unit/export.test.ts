import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  BUNDLE_FILES,
  CAPACITOR,
  CHECKLIST_TEXT,
  EXPORT_DEFAULTS,
  exportFileName,
  GAME_RUNTIME_DIR,
  PWA_ICONS,
} from '@config/export_config';
import { containRect } from '@/features/export/captureScreenshots';
import {
  bundleAssetPath,
  bundledManifest,
  nativeProjectFiles,
  webBundleFiles,
} from '@/lib/export/bundle';
import {
  featureGraphics,
  iosScreenshots,
  playScreenshots,
  storeChecklist,
  worstStatus,
} from '@/lib/export/checklist';
import { idPart, resolveExportSettings } from '@/lib/export/settings';
import { indexHtml } from '@/lib/export/templates';
import { buildManifest } from '@/lib/game/manifest';
import type { Asset } from '@/lib/schemas/asset';
import { defaultProjectSettings, projectSchema, type Project } from '@/lib/schemas/project';

const project: Project = {
  id: 'p1',
  name: 'Neon Courier',
  description: '',
  tags: [],
  coverAssetId: null,
  gameType: '2d',
  platformFocus: 'mobile_first',
  settings: defaultProjectSettings(),
  archived: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};
const KEY = (n: number) => `p1/${String(n).padStart(8, '0')}-e89b-42d3-a456-426614174000.png`;

let n = 0;
function image(width: number, height: number, patch: Partial<Asset> = {}): Asset {
  n += 1;
  return {
    id: `a${n}`,
    projectId: 'p1',
    name: `Image ${n}`,
    description: '',
    purpose: 'game',
    categoryId: 'character',
    promoType: null,
    tags: [],
    kind: 'image',
    text: null,
    file: { key: KEY(n), mimeType: 'image/png', size: 1, width, height },
    source: 'generated',
    lineage: null,
    onReferenceBoard: false,
    pinnedReferenceIds: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '',
    ...patch,
  };
}
const withExport = (own: Project['settings']['export']): Project => ({
  ...project,
  settings: { ...project.settings, export: own },
});

describe('export settings', () => {
  it('defaults from the project and its Platform Focus', () => {
    expect(resolveExportSettings(project)).toEqual({
      targets: ['ios', 'android', 'web'],
      appName: 'Neon Courier',
      bundleId: `${EXPORT_DEFAULTS.idPrefix}.neoncourier`,
      applicationId: `${EXPORT_DEFAULTS.idPrefix}.neoncourier`,
      version: '1.0.0',
      buildNumber: 1,
      iconAssetId: null,
      splashAssetId: null,
      backgroundColor: EXPORT_DEFAULTS.backgroundColor,
      privacyPolicyUrl: '',
    });
    const web = resolveExportSettings({ ...project, platformFocus: 'web_first' });
    expect(web.targets[0]).toBe('web');
    const own = resolveExportSettings(withExport({ appName: 'Courier', buildNumber: 7 }));
    expect(own).toMatchObject({ appName: 'Courier', buildNumber: 7 });
    expect(idPart('2 Fast!')).toBe('app2fast');
  });

  it('is added to projects stored before Phase 8', () => {
    const old: Partial<Project['settings']> = defaultProjectSettings();
    delete old.export;
    expect(projectSchema.parse({ ...project, settings: old }).settings.export).toEqual({});
  });

  it('names downloads after the app', () => {
    expect(exportFileName('Neon Courier!', 'web')).toBe('Neon-Courier-web.zip');
    expect(exportFileName('***', 'native')).toBe('game-native.zip');
  });
});

describe('store checklist', () => {
  const icon = image(1024, 1024);
  const splash = image(2732, 2732);
  const shot = (w: number, h: number) => image(w, h, { purpose: 'promo', promoType: 'store_art' });
  const ready = withExport({
    bundleId: 'com.studio.courier',
    applicationId: 'com.studio.courier',
    iconAssetId: icon.id,
    splashAssetId: splash.id,
    privacyPolicyUrl: 'https://studio.example/privacy',
  });
  const storeAssets = [
    icon,
    splash,
    shot(1320, 2868),
    shot(1080, 1920),
    shot(1080, 1920), // Google Play needs two
    image(1024, 500, { purpose: 'promo', promoType: 'image_ad' }),
  ];

  it('passes when everything is in place', () => {
    const list = storeChecklist(resolveExportSettings(ready), storeAssets);
    expect(worstStatus(list.ios!)).toBe('pass');
    expect(worstStatus(list.android!)).toBe('pass');
    // HTTPS can only be checked once the game is hosted.
    expect(worstStatus(list.web!)).toBe('warn');
  });

  it('says what’s missing for a new project', () => {
    const list = storeChecklist(resolveExportSettings(project), []);
    const status = (target: 'ios' | 'android', id: string) =>
      list[target]!.find((i) => i.id === id)?.status;
    expect(status('ios', 'bundleId')).toBe('warn'); // com.example
    expect(status('ios', 'icon')).toBe('fail');
    expect(status('ios', 'privacy')).toBe('fail');
    expect(status('ios', 'screenshots')).toBe('fail');
    expect(status('android', 'featureGraphic')).toBe('fail');
    expect(status('android', 'permissions')).toBe('pass');
    expect(list.ios!.find((i) => i.id === 'icon')?.detail).toBe(CHECKLIST_TEXT.icon.fix);
  });

  it('checks IDs, versions, names, icon size, and privacy links', () => {
    const oblong = image(500, 400);
    const check = (own: Project['settings']['export'], target: 'ios' | 'android', id: string) =>
      storeChecklist(resolveExportSettings(withExport(own)), [icon, oblong])[target]?.find(
        (i) => i.id === id,
      )?.status;
    expect(check({ bundleId: 'courier' }, 'ios', 'bundleId')).toBe('fail');
    expect(check({ applicationId: 'com.1studio.game' }, 'android', 'appId')).toBe('fail');
    expect(check({ bundleId: 'com.my-studio.game' }, 'ios', 'bundleId')).toBe('pass');
    expect(check({ version: '1.0' }, 'ios', 'version')).toBe('fail');
    expect(check({ buildNumber: 0 }, 'ios', 'version')).toBe('fail');
    expect(check({ appName: ' ' }, 'ios', 'name')).toBe('fail');
    expect(check({ privacyPolicyUrl: 'http://x.example' }, 'ios', 'privacy')).toBe('fail');
    expect(check({ iconAssetId: oblong.id }, 'ios', 'icon')).toBe('warn'); // not square
    expect(check({ targets: ['web'] }, 'ios', 'icon')).toBeUndefined();
  });

  it('counts store screenshots and feature graphics by size', () => {
    const assets = [
      image(1320, 2868, { purpose: 'promo', promoType: 'store_art' }),
      image(2796, 1290, { purpose: 'promo', promoType: 'image_ad' }), // iPhone size, any promo type
      image(1080, 1920, { purpose: 'promo', promoType: 'store_art' }),
      image(1080, 2400, { purpose: 'promo', promoType: 'store_art' }), // taller than 2:1
      image(1080, 1920, { purpose: 'game' }), // not promotional
      image(1024, 500, { purpose: 'promo', promoType: 'image_ad' }),
    ];
    expect(iosScreenshots(assets)).toHaveLength(2);
    // Only 1080×1920: 1320×2868 and 1080×2400 are taller than Google Play's 2:1.
    expect(playScreenshots(assets)).toHaveLength(1);
    expect(featureGraphics(assets)).toHaveLength(1);
  });
});

describe('bundles', () => {
  const hero = image(64, 64);
  const manifest = buildManifest(project, [hero]);
  const settings = resolveExportSettings(withExport({ appName: 'Neon <Courier>' }));
  const input = {
    settings,
    manifest,
    runtime: 'console.log("game")',
    assetFiles: { [hero.file!.key]: new Uint8Array([1, 2, 3]) },
    icons: Object.fromEntries(PWA_ICONS.map((i) => [i.file, new Uint8Array([9])])),
  };

  it('points the game at its bundled files', () => {
    expect(bundleAssetPath(hero.file!.key)).toBe(`assets/${hero.file!.key.split('/')[1]}`);
    expect(bundledManifest(manifest).assets[0].url).toBe(bundleAssetPath(hero.file!.key));
  });

  it('makes an installable web build', () => {
    const files = webBundleFiles(input);
    expect(files[bundleAssetPath(hero.file!.key)]).toEqual(new Uint8Array([1, 2, 3]));
    expect(files[BUNDLE_FILES.runtime]).toBe(input.runtime);
    const web = JSON.parse(files[BUNDLE_FILES.webManifest] as string);
    expect(web).toMatchObject({
      name: 'Neon <Courier>',
      start_url: './',
      display: 'fullscreen',
      orientation: 'portrait',
    });
    const sizes = web.icons.map((i: { sizes: string }) => i.sizes);
    expect(sizes).toEqual(['192x192', '512x512', '512x512']);
    for (const i of web.icons) expect(files[i.src]).toBeDefined();
    const html = files[BUNDLE_FILES.html] as string;
    expect(html).toContain('<title>Neon &#60;Courier&#62;</title>');
    expect(html).toContain('data-sw="1"');
    expect(html).toContain(`<link rel="manifest" href="${BUNDLE_FILES.webManifest}"`);
    const sw = files[BUNDLE_FILES.serviceWorker] as string;
    for (const path of Object.keys(files).filter((p) => p !== BUNDLE_FILES.serviceWorker)) {
      expect(sw).toContain(`"./${path}"`);
    }
  });

  it('makes a Capacitor project around the same game', () => {
    const files = nativeProjectFiles({
      ...input,
      capacitorIcon: new Uint8Array([4]),
      capacitorSplash: new Uint8Array([5]),
    });
    expect(files[`${CAPACITOR.webDir}/${BUNDLE_FILES.html}`]).not.toContain('data-sw');
    expect(files[`${CAPACITOR.webDir}/${BUNDLE_FILES.serviceWorker}`]).toBeUndefined();
    expect(files[`${CAPACITOR.webDir}/${bundleAssetPath(hero.file!.key)}`]).toBeDefined();
    const pkg = JSON.parse(files['package.json'] as string);
    expect(pkg.dependencies['@capacitor/core']).toBe(CAPACITOR.version);
    expect(pkg.scripts['setup:android']).toContain('npx cap add android');
    expect(pkg.scripts.assets).toContain(settings.backgroundColor);
    expect(JSON.parse(files['capacitor.config.json'] as string)).toMatchObject({
      appId: settings.applicationId,
      appName: 'Neon <Courier>',
      webDir: CAPACITOR.webDir,
    });
    expect(JSON.parse(files['app-settings.json'] as string)).toMatchObject({
      iosBundleId: settings.bundleId,
      orientation: 'portrait',
    });
    expect(files[`${CAPACITOR.assetsDir}/${CAPACITOR.iconFile}`]).toEqual(new Uint8Array([4]));
    expect(files['README.md']).toContain('npm run setup:android');
  });

  it('only shows the service worker in the web build', () => {
    expect(indexHtml(settings, { serviceWorker: false })).not.toContain('manifest');
  });
});

describe('screenshots and runtime', () => {
  it('fits a capture inside a store size, centered', () => {
    expect(containRect(720, 1280, 1080, 1920)).toEqual({ dx: 0, dy: 0, dw: 1080, dh: 1920 });
    const r = containRect(720, 1280, 1320, 2868);
    expect(r.dw).toBe(1320);
    expect(r.dy).toBeCloseTo((2868 - r.dh) / 2);
  });

  it('builds the runtime where the export looks for it', () => {
    const script = readFileSync('scripts/build-game-runtime.mjs', 'utf8');
    expect(script).toContain(`OUT_DIR = '${GAME_RUNTIME_DIR}'`);
  });
});

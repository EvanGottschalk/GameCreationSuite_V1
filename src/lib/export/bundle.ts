import {
  APPLE_TOUCH_ICON,
  BUNDLE_FILES as F,
  CAPACITOR,
  PWA_DISPLAY,
  PWA_ICONS,
} from '@config/export_config';
import type { GameManifest } from '@/lib/game/manifest';
import type { ExportSettings } from '@/lib/schemas/project';
import { idPart } from './settings';
import { applySettingsScript, indexHtml, nativeReadme, serviceWorker } from './templates';

// The files of the exported bundles, as a map of path → contents. Pure: the browser supplies the
// runtime, the asset files, and the rendered icons, and zips the result (src/features/export).

export type BundleFiles = Record<string, string | Uint8Array>;

export interface BundleInput {
  settings: ExportSettings;
  manifest: GameManifest;
  /** The template's standalone runtime (public/game-runtime/<id>.js). */
  runtime: string;
  /** File key → bytes, for every manifest asset. */
  assetFiles: Record<string, Uint8Array>;
  /** Icon file name (PWA_ICONS, APPLE_TOUCH_ICON) → PNG bytes. */
  icons: Record<string, Uint8Array>;
}

/** Where an asset file goes in the bundle: assets/<file name>. */
export const bundleAssetPath = (fileKey: string) =>
  `${F.assetsDir}/${fileKey.slice(fileKey.lastIndexOf('/') + 1)}`;

/** The manifest with relative URLs, so the game runs from any folder or app shell. */
export function bundledManifest(manifest: GameManifest): GameManifest {
  return {
    ...manifest,
    assets: manifest.assets.map((a) => ({ ...a, url: bundleAssetPath(a.fileKey) })),
  };
}

function webManifest(settings: ExportSettings, manifest: GameManifest) {
  return {
    name: settings.appName,
    short_name: settings.appName,
    start_url: './',
    scope: './',
    display: PWA_DISPLAY,
    orientation: manifest.profiles.mobile.orientation,
    background_color: settings.backgroundColor,
    theme_color: settings.backgroundColor,
    icons: PWA_ICONS.map((i) => ({
      src: `${F.iconsDir}/${i.file}`,
      sizes: `${i.size}x${i.size}`,
      type: 'image/png',
      purpose: i.purpose,
    })),
  };
}

/** Files every bundle shares: the page, the runtime, the manifest, and the asset files. */
function gameFiles(input: BundleInput, withServiceWorker: boolean): BundleFiles {
  const files: BundleFiles = {
    [F.html]: indexHtml(input.settings, { serviceWorker: withServiceWorker }),
    [F.runtime]: input.runtime,
    [F.manifest]: JSON.stringify(bundledManifest(input.manifest)),
  };
  for (const asset of input.manifest.assets) {
    const data = input.assetFiles[asset.fileKey];
    if (data) files[bundleAssetPath(asset.fileKey)] = data;
  }
  return files;
}

/** The web build: an installable PWA that works offline. */
export function webBundleFiles(input: BundleInput): BundleFiles {
  const files = gameFiles(input, true);
  files[F.webManifest] = JSON.stringify(webManifest(input.settings, input.manifest), null, 2);
  for (const icon of [...PWA_ICONS, APPLE_TOUCH_ICON]) {
    const data = input.icons[icon.file];
    if (data) files[`${F.iconsDir}/${icon.file}`] = data;
  }
  // Cache every file, keyed by the content, so a new export replaces the old cache.
  const cached = ['./', ...Object.keys(files).map((p) => `./${p}`), `./${F.webManifest}`];
  files[F.serviceWorker] = serviceWorker(
    `${idPart(input.settings.appName)}-${input.settings.version}-${input.manifest.revision}`,
    [...new Set(cached)],
  );
  return files;
}

export interface NativeInput extends BundleInput {
  /** 1024 px icon and 2732 px splash PNGs, for @capacitor/assets. */
  capacitorIcon: Uint8Array;
  capacitorSplash: Uint8Array;
}

/** The native project: Capacitor around the game, with a setup script per platform. */
export function nativeProjectFiles(input: NativeInput): BundleFiles {
  const s = input.settings;
  const files: BundleFiles = {};
  for (const [path, data] of Object.entries(gameFiles(input, false))) {
    files[`${CAPACITOR.webDir}/${path}`] = data;
  }
  const assetsCmd = `capacitor-assets generate --iconBackgroundColor '${s.backgroundColor}' --splashBackgroundColor '${s.backgroundColor}' --splashBackgroundColorDark '${s.backgroundColor}'`;
  files['package.json'] = JSON.stringify(
    {
      name: idPart(s.appName),
      version: s.version,
      private: true,
      engines: { node: `>=${CAPACITOR.nodeVersion}` },
      scripts: {
        'setup:android':
          'npm install && npx cap add android && npm run assets && npm run apply && npx cap sync android',
        'setup:ios':
          'npm install && npx cap add ios && npm run assets && npm run apply && npx cap sync ios',
        assets: assetsCmd,
        apply: 'node apply-app-settings.mjs',
        sync: 'npx cap sync',
        'open:android': 'npx cap open android',
        'open:ios': 'npx cap open ios',
      },
      dependencies: {
        '@capacitor/android': CAPACITOR.version,
        '@capacitor/core': CAPACITOR.version,
        '@capacitor/ios': CAPACITOR.version,
      },
      devDependencies: {
        '@capacitor/assets': CAPACITOR.assetsVersion,
        '@capacitor/cli': CAPACITOR.version,
      },
    },
    null,
    2,
  );
  files['capacitor.config.json'] = JSON.stringify(
    {
      appId: s.applicationId,
      appName: s.appName,
      webDir: CAPACITOR.webDir,
      backgroundColor: s.backgroundColor,
    },
    null,
    2,
  );
  files['app-settings.json'] = JSON.stringify(
    {
      iosBundleId: s.bundleId,
      androidApplicationId: s.applicationId,
      version: s.version,
      buildNumber: s.buildNumber,
      orientation: input.manifest.profiles.mobile.orientation,
    },
    null,
    2,
  );
  files['apply-app-settings.mjs'] = applySettingsScript();
  files['README.md'] = nativeReadme(s);
  files['.gitignore'] = 'node_modules/\n';
  files[`${CAPACITOR.assetsDir}/${CAPACITOR.iconFile}`] = input.capacitorIcon;
  files[`${CAPACITOR.assetsDir}/${CAPACITOR.splashFile}`] = input.capacitorSplash;
  files[`${CAPACITOR.assetsDir}/${CAPACITOR.splashDarkFile}`] = input.capacitorSplash;
  return files;
}

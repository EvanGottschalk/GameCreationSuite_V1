// Export (Phase 8): app identity rules, store requirements, the web (PWA) and native (Capacitor)
// bundles, the game runtime file, and all text for Project Settings → Export and its checklist.
// Used by src/lib/export/*, src/features/export/*, scripts/build-game-runtime.mjs, and the
// Device Preview's screenshot capture.

import type { GameTemplateId } from './game_config';

// ─── Targets ───────────────────────────────────────────────────────────────────
export const EXPORT_TARGET_IDS = ['web', 'ios', 'android'] as const;
export type ExportTargetId = (typeof EXPORT_TARGET_IDS)[number];
export const EXPORT_TARGET_LABELS: Record<ExportTargetId, string> = {
  web: 'Web (installable PWA)',
  ios: 'iOS (App Store)',
  android: 'Android (Google Play)',
};

// ─── App identity ──────────────────────────────────────────────────────────────
export const EXPORT_DEFAULTS = {
  version: '1.0.0',
  buildNumber: 1,
  /** Reverse-domain prefix for new bundle IDs; the checklist asks for the user's own. */
  idPrefix: 'com.example',
  backgroundColor: '#14111c',
};
export const EXPORT_LIMITS = {
  appNameMax: 30, // The App Store's limit (Google Play allows 30 too)
  idMax: 155,
  urlMax: 2000,
  buildNumberMax: 2_100_000_000, // Google Play's versionCode limit
};
// iOS bundle IDs: letters, digits, hyphens, and dots, at least two parts.
export const IOS_BUNDLE_ID_PATTERN = /^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/;
// Android application IDs: each part starts with a letter; letters, digits, underscores.
export const ANDROID_APP_ID_PATTERN = /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/;
export const VERSION_PATTERN = /^\d+\.\d+\.\d+$/;
export const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

// ─── Store requirements (checked 2026-11-30) ───────────────────────────────────
export const STORE_RULES = {
  /** App icon: square; the App Store needs 1024 px, Google Play 512 px. */
  iconMinSide: 1024,
  /** Splash source: Capacitor's asset generator recommends 2732 px square. */
  splashMinSide: 2732,
  /** App Store 6.9-inch iPhone screenshots (portrait or landscape). At least 1. */
  iosScreenshotSizes: [
    { width: 1320, height: 2868 },
    { width: 1290, height: 2796 },
  ],
  iosScreenshotsMin: 1,
  /** Google Play phone screenshots: sides 320–3840 px, long side at most twice the short. */
  playScreenshotMinSide: 320,
  playScreenshotMaxSide: 3840,
  playScreenshotMaxRatio: 2,
  playScreenshotsMin: 2,
  playFeatureGraphic: { width: 1024, height: 500 },
};

// ─── Game runtime and bundles ──────────────────────────────────────────────────
// The template's standalone runtime, built by scripts/build-game-runtime.mjs into public/.
export const GAME_RUNTIME_DIR = 'public/game-runtime';
export const gameRuntimeUrl = (id: GameTemplateId) => `/game-runtime/${id}.js`;

// File names inside the exported bundles.
export const BUNDLE_FILES = {
  html: 'index.html',
  runtime: 'game.js',
  manifest: 'game-manifest.json',
  webManifest: 'manifest.webmanifest',
  serviceWorker: 'sw.js',
  assetsDir: 'assets',
  iconsDir: 'icons',
};
// PWA icons made from the app icon. Maskable icons keep the art inside the middle 80%.
export const PWA_ICONS = [
  { file: 'icon-192.png', size: 192, purpose: 'any' },
  { file: 'icon-512.png', size: 512, purpose: 'any' },
  { file: 'icon-maskable-512.png', size: 512, purpose: 'maskable' },
] as const;
export const MASKABLE_SAFE_ZONE = 0.8;
export const APPLE_TOUCH_ICON = { file: 'apple-touch-icon.png', size: 180 };
export const PWA_DISPLAY = 'fullscreen';

// Capacitor project (opened in Xcode / Android Studio after its setup command).
export const CAPACITOR = {
  version: '^9.0.0',
  assetsVersion: '^4.0.0',
  /** Capacitor 9's CLI needs Node.js 24 or newer (checked 2026-11-30). */
  nodeVersion: 24,
  webDir: 'www',
  /** Sources for @capacitor/assets, which makes every icon and splash size. */
  assetsDir: 'assets',
  iconFile: 'icon-only.png',
  iconSize: 1024,
  splashFile: 'splash.png',
  splashDarkFile: 'splash-dark.png',
  splashSize: 2732,
};

const fileSafe = (name: string) =>
  name
    .replace(/[^\w\- ]+/g, '')
    .trim()
    .replace(/\s+/g, '-');
export const exportFileName = (appName: string, kind: 'web' | 'native') =>
  `${fileSafe(appName) || 'game'}-${kind}.zip`;

// ─── Screenshot capture (Device Preview) ───────────────────────────────────────
// A phone capture is saved at both stores' sizes (turned for landscape).
export const CAPTURE_SIZES = [
  { id: 'app_store', label: 'App Store iPhone', width: 1320, height: 2868 },
  { id: 'google_play', label: 'Google Play phone', width: 1080, height: 1920 },
];

// ─── Text ──────────────────────────────────────────────────────────────────────
export const EXPORT_TEXT = {
  intro:
    'Package the game for the web and the app stores. Fill in the details, fix anything the checklist flags, then download.',
  targetsHeading: 'Targets',
  targetsHelp: 'Defaults follow the Platform Focus.',
  identityHeading: 'App details',
  appNameLabel: 'App name',
  appNameHelp: (max: number) => `Shown under the icon. At most ${max} characters.`,
  bundleIdLabel: 'iOS bundle ID',
  appIdLabel: 'Android application ID',
  idHelp: 'Reverse domain, e.g. com.yourstudio.neoncourier. It can’t change after release.',
  versionLabel: 'Version',
  versionHelp: 'Three numbers, e.g. 1.0.0.',
  buildLabel: 'Build number',
  buildHelp: 'Raise it for every upload to a store.',
  looksHeading: 'Icon and splash screen',
  iconLabel: 'App icon',
  iconHelp: 'A square image, at least 1024 × 1024. Make one with Promotional → App icon.',
  splashLabel: 'Splash screen',
  splashHelp: 'Shown while the app opens. Make one with Promotional → Splash screen.',
  noImage: 'None',
  colorLabel: 'Background color',
  colorHelp: 'Behind the splash screen and the app while it loads.',
  privacyLabel: 'Privacy policy URL',
  privacyHelp: 'Both stores require one, even for games that collect nothing.',
  privacyPlaceholder: 'https://yourstudio.com/privacy',
  checklistHeading: 'Store readiness',
  downloadsHeading: 'Download',
  downloadWeb: 'Download web build (.zip)',
  downloadWebHelp:
    'An installable web app (PWA). Upload the folder to any static host, such as Vercel, Netlify, or GitHub Pages.',
  downloadNative: 'Download native project (.zip)',
  downloadNativeHelp:
    'A Capacitor project. Unzip it, run “npm run setup:android” or “npm run setup:ios” (Node.js 24 or newer), then open it in Android Studio or Xcode (on a Mac). Its README explains each step.',
  building: 'Packaging…',
  unsavedNote: 'Downloads use the values on this page, saved or not.',
  noTemplate: 'This project’s game type doesn’t have a template yet, so it can’t be exported.',
  later:
    'After V1: automatic signing, cloud builds, and uploading to App Store Connect and Google Play Console.',
  // Device Preview
  capture: 'Capture store screenshots',
  capturing: 'Capturing…',
  captureName: (store: string) => `Screenshot (${store})`,
};

export const EXPORT_TOAST_TEXT = {
  downloaded: 'Export downloaded',
  failed: 'Export failed',
  captured: (n: number) => (n === 1 ? 'Store screenshot saved' : `${n} store screenshots saved`),
  captureFailed: 'Couldn’t capture a screenshot',
};

export const EXPORT_ERRORS = {
  runtime: 'The game runtime couldn’t be loaded. Restart the dev server and try again.',
  file: (name: string) => `The file for “${name}” couldn’t be loaded.`,
  image: (name: string) => `“${name}” couldn’t be read as an image.`,
};

// Checklist item text. `fix` says what to do when an item isn't passing.
export const CHECKLIST_TEXT = {
  status: { pass: 'Ready', warn: 'Check', fail: 'Missing' },
  appName: { label: 'App name', fix: 'Enter a name of at most 30 characters.' },
  bundleId: {
    label: 'Bundle ID',
    fix: 'Use letters, numbers, hyphens, and dots, e.g. com.yourstudio.game.',
  },
  appId: {
    label: 'Application ID',
    fix: 'Each part starts with a letter, e.g. com.yourstudio.game.',
  },
  ownDomain: 'Replace “com.example” with your own domain before you publish.',
  version: {
    label: 'Version and build number',
    fix: 'Use a version like 1.0.0 and a whole build number.',
  },
  icon: {
    label: 'App icon',
    fix: 'Pick a square image in App icon.',
    small: (side: number) =>
      `The icon is ${side} px; it will be enlarged to 1024 px and may look soft.`,
    notSquare: 'The icon isn’t square, so its edges will be cropped.',
  },
  splash: {
    label: 'Splash screen',
    fix: 'Pick an image in Splash screen, or the background color is used alone.',
    small: (side: number) => `The splash image is ${side} px; 2732 px or larger looks sharpest.`,
  },
  privacy: { label: 'Privacy policy URL', fix: 'Enter an https:// link to your privacy policy.' },
  permissions: {
    label: 'Permission descriptions',
    detail:
      'The starter game uses no camera, microphone, location, or tracking, so none are needed.',
  },
  iosScreenshots: {
    label: 'iPhone screenshots (6.9-inch)',
    fix: 'Capture one in the Device Preview, or export App Store iPhone screenshots from the Ad Composer.',
    count: (n: number) => (n === 1 ? '1 screenshot' : `${n} screenshots`),
  },
  playScreenshots: {
    label: 'Phone screenshots',
    fix: 'Capture at least two in the Device Preview (Store listing art).',
    count: (n: number) => (n === 1 ? '1 screenshot' : `${n} screenshots`),
  },
  featureGraphic: {
    label: 'Feature graphic (1024 × 500)',
    fix: 'Save one from the Ad Composer with the “Google Play feature graphic” format.',
  },
  pwaIcon: {
    label: 'Install icons',
    fix: 'Pick an app icon; the 192 and 512 px icons are made from it.',
  },
  pwaName: { label: 'App name', fix: 'Enter an app name.' },
  serviceWorker: {
    label: 'Works offline',
    detail: 'The service worker caches the game, so it installs and runs without a connection.',
  },
  https: {
    label: 'Served over HTTPS',
    detail:
      'Browsers only install web apps from https:// (or localhost). Static hosts do this for you.',
  },
};

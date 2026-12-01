// The running game (Phase 7): templates, the asset manifest, the /play route, the starter game's
// tuning and text, and the Device Preview panel (devices, resolutions, text).
// Used by src/game/*, src/lib/game/*, src/features/preview/*, src/app/play/*, and
// src/app/api/play/*. UI profiles live in config/game_platform_config.ts.

import type { GameTypeId } from './game_platform_config';
import { ROUTES } from './routes_config';

// ─── Templates ─────────────────────────────────────────────────────────────────
// A template turns a project's manifest into a running game. V1 has the 2D Phaser template; a 3D
// one plugs into the same registry (src/game/registry.ts).
export const GAME_TEMPLATE_IDS = ['phaser2d'] as const;
export type GameTemplateId = (typeof GAME_TEMPLATE_IDS)[number];

export const GAME_TEMPLATE_FOR_TYPE: Partial<Record<GameTypeId, GameTemplateId>> = {
  '2d': 'phaser2d',
};

// ─── Routes and storage ────────────────────────────────────────────────────────
// The game runs at /play/<projectId> and reads /play/<projectId>/manifest.json. The Workspace
// writes the manifest with PUT /api/play/<projectId>/manifest whenever the project's assets change.
export const playRoute = (projectId: string) => `${ROUTES.play}/${encodeURIComponent(projectId)}`;
export const playManifestRoute = (projectId: string) => `${playRoute(projectId)}/manifest.json`;
export const playManifestApiRoute = (projectId: string) =>
  `/api/play/${encodeURIComponent(projectId)}/manifest`;
// Where manifests were kept on disk before Phase 9 (now the GameManifest table). Unused; kept so
// old folders are recognizable.
export const MANIFEST_STORAGE_DIR = '.local-storage/manifests';
export const MANIFEST_VERSION = 1;
export const MANIFEST_RESPONSE_HEADERS = { 'Cache-Control': 'no-store' };
// Errors the manifest routes return as `{ error }`.
export const PLAY_ERRORS = {
  badRequest: 'The game manifest was invalid.',
  saveFailed: 'The game manifest couldn’t be saved.',
  notBuilt: 'This game hasn’t been built yet.',
  network: 'The server couldn’t be reached.',
};
// Most assets one manifest may list.
export const MANIFEST_ASSETS_MAX = 500;
// Wait this long after the last asset change before writing the manifest (ms).
export const MANIFEST_SYNC_DELAY_MS = 400;

// The Workspace tells running games (preview iframes and /play tabs) that the manifest changed.
export const PLAY_CHANNEL = 'gcs-play';

// Query flags the Device Preview adds to /play: force a profile, and the device's safe areas
// (CSS px, "top,right,bottom,left"), because a preview iframe has no real notch.
export const PLAY_QUERY = { profile: 'profile', safe: 'safe' } as const;

// Which categories the starter game uses, and how (built-in category ids).
export const GAME_ROLES = {
  player: 'character',
  collectible: 'item',
  obstacle: 'object',
  background: 'setting',
} as const;

// ─── Starter game tuning ───────────────────────────────────────────────────────
// Logical game size per orientation; the canvas scales to fit (letterboxed).
export const GAME_SIZE = {
  portrait: { width: 720, height: 1280 },
  landscape: { width: 1280, height: 720 },
};
export const GAME_TUNING = {
  playerSpeed: 420, // px per second
  /** Sprite sizes as a share of the shorter side. */
  playerSize: 0.16,
  collectibleSize: 0.09,
  obstacleSize: 0.14,
  collectibles: 6,
  obstacles: 4,
  /** Spawned things keep this far from each other and the player (share of the shorter side). */
  spawnGap: 0.12,
  /** Tap to move / click to move: stop this close to the target (px). */
  arriveDistance: 8,
  joystickRadius: 70, // px at the standard size
  hudFontSize: 34, // px at the standard size
  hudMargin: 24, // px
  collectPop: 1.35, // Scale of the pop when an item is collected
  collectMs: 220, // Length of that pop
  bobMs: 900, // Collectibles bob up and down this often
  bobHeight: 0.01, // How far they bob (share of the shorter side)
  hintMs: 4000, // The controls hint shows this long, then fades
  fadeMs: 800,
  hintFontScale: 0.6, // Hint and empty-state text, as a share of the HUD font size
};
// The /play page around the canvas (letterbox, safe areas, messages). Fixed colors: the game
// looks the same whatever the app's theme.
export const PLAY_PAGE_COLORS = {
  background: '#000000',
  text: '#ffffff',
  muted: 'rgba(255, 255, 255, 0.7)',
  overlay: 'rgba(0, 0, 0, 0.92)',
};
// The game's HUD font (a system font, so the exported game needs no font files).
export const GAME_FONT = 'system-ui, sans-serif';

// Images are requested with CORS, so the canvas stays readable (screenshot capture) when a file
// is served from Cloudflare R2 through a redirect (Phase 9).
export const GAME_LOADER_CROSS_ORIGIN = 'anonymous';
// Colors used when the project has no Setting yet, and for placeholder shapes. Part of the game,
// not the app's theme.
export const GAME_COLORS = {
  sky: 0x1b1033,
  ground: 0x2b1a55,
  player: 0x8b5cf6,
  collectible: 0x34d399,
  obstacle: 0x64748b,
  hudText: '#ffffff',
  hudShadow: '#000000',
  joystickBase: 0xffffff,
  joystickAlpha: 0.18,
  knobAlpha: 0.45,
  letterbox: '#000000',
};

export const GAME_TEXT = {
  score: (n: number) => `Score ${n}`,
  emptyHint:
    'Save a Character, some Items and Objects, and a Setting to the library. They appear here as the player, collectibles, obstacles, and the background.',
  controlsHint: {
    joystick: 'Drag the joystick to move',
    tap: 'Tap where you want to go',
    keyboard: 'Move with WASD or the arrow keys',
    mouse: 'Click where you want to go',
  },
  rotate: (orientation: string) => `Rotate your device to ${orientation} to play.`,
  orientationWords: { portrait: 'portrait', landscape: 'landscape' },
  loading: 'Loading the game…',
  noManifest: 'This game hasn’t been built yet. Open the project in the Workspace to build it.',
  notSupported: 'This project’s game type doesn’t have a template yet.',
  pageTitle: (name: string) => `Play ${name}`,
};

// ─── Device Preview panel ──────────────────────────────────────────────────────
export interface PhonePreset {
  id: string;
  label: string;
  /** Portrait viewport in CSS px. */
  width: number;
  height: number;
  /** Shown for reference; the preview iframe uses the computer's own pixel ratio. */
  pixelRatio: number;
  /** Portrait safe-area insets in CSS px. */
  safe: { top: number; right: number; bottom: number; left: number };
  /** Bezel corner radius in CSS px. */
  radius: number;
}

// Generic sizes (not specific products).
export const PHONE_PRESETS: PhonePreset[] = [
  {
    id: 'iphone_size',
    label: 'iPhone size (393 × 852)',
    width: 393,
    height: 852,
    pixelRatio: 3,
    safe: { top: 59, right: 0, bottom: 34, left: 0 },
    radius: 48,
  },
  {
    id: 'iphone_large',
    label: 'Large iPhone size (440 × 956)',
    width: 440,
    height: 956,
    pixelRatio: 3,
    safe: { top: 62, right: 0, bottom: 34, left: 0 },
    radius: 52,
  },
  {
    id: 'android_size',
    label: 'Android size (412 × 915)',
    width: 412,
    height: 915,
    pixelRatio: 2.625,
    safe: { top: 32, right: 0, bottom: 24, left: 0 },
    radius: 36,
  },
  {
    id: 'android_small',
    label: 'Small Android (360 × 800)',
    width: 360,
    height: 800,
    pixelRatio: 3,
    safe: { top: 28, right: 0, bottom: 24, left: 0 },
    radius: 30,
  },
];

export const DESKTOP_PRESETS = [
  { id: '1280x720', label: '1280 × 720', width: 1280, height: 720 },
  { id: '1366x768', label: '1366 × 768', width: 1366, height: 768 },
  { id: '1440x900', label: '1440 × 900', width: 1440, height: 900 },
  { id: '1920x1080', label: '1920 × 1080', width: 1920, height: 1080 },
];

export const PREVIEW_VIEW_IDS = ['both', 'phone', 'desktop'] as const;
export type PreviewViewId = (typeof PREVIEW_VIEW_IDS)[number];

// Frames never scale above this (1 = actual CSS size).
export const PREVIEW_MAX_SCALE = 1;
// Space around each frame inside its half of the panel (px).
export const PREVIEW_FRAME_PADDING = 16;
// The phone bezel's thickness and the desktop window's title bar height (px, before scaling).
export const PHONE_BEZEL = 12;
export const DESKTOP_TITLEBAR = 36;
// The phone's body and notch are drawn as hardware, not app UI, so they keep fixed colors.
export const PHONE_COLORS = { bezel: '#14111c', notch: '#000000' };
// The notch's width as a share of the phone's width (its height is the top safe area, less a gap).
export const NOTCH_WIDTH = 0.32;
export const NOTCH_GAP = 10;
// The desktop window's title bar dots.
export const WINDOW_DOT_COLORS = ['#ff5f57', '#febc2e', '#28c840'];

// Per-project preview choices (saved in the database, config/data_config.ts SYNCED_DOCUMENTS).
export const DEVICE_PREVIEW_STORAGE_KEY = 'gcs-device-preview';

export const DEVICE_PREVIEW_TEXT = {
  viewLabel: 'Show',
  views: { both: 'Both', phone: 'Phone', desktop: 'Desktop' },
  phoneLabel: 'Phone',
  desktopLabel: 'Window size',
  rotate: 'Rotate phone',
  reload: 'Reload game',
  openTab: 'Open in a new tab',
  phoneFrame: (label: string, landscape: boolean) =>
    `Game on ${label}, ${landscape ? 'landscape' : 'portrait'}`,
  desktopFrame: (label: string) => `Game in a desktop window, ${label}`,
  // Under each frame: what it shows and how much it's scaled down.
  caption: (label: string, percent: number) => `${label}, shown at ${percent}%`,
  phoneCaption: (label: string, landscape: boolean) =>
    `${label}, ${landscape ? 'landscape' : 'portrait'}`,
  building: 'Building the game…',
  buildFailed: 'The game couldn’t be built. Try reloading.',
  noTemplate: 'This project’s game type doesn’t have a template yet.',
  addressBar: (url: string) => url,
};

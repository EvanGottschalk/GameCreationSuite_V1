// Game types and Platform Focus choices for projects.
// Used by src/features/projects/* (Create Project, project cards, Project Settings → Platforms),
// and later by the game templates (Phase 7) and export (Phase 8).

// ─── Game type ─────────────────────────────────────────────────────────────────
export const GAME_TYPE_IDS = ['2d', '3d'] as const;
export type GameTypeId = (typeof GAME_TYPE_IDS)[number];

export interface GameTypeOption {
  id: GameTypeId;
  label: string;
  description: string; // One line under the label in Create Project
  engine: string; // Shown in Project Settings → General
  available: boolean; // false = shown disabled with COMING_SOON_LABEL
}

export const GAME_TYPES: GameTypeOption[] = [
  {
    id: '2d',
    label: '2D',
    description: 'Sprites and flat scenes, built on Phaser.',
    engine: 'Phaser',
    available: true,
  },
  {
    id: '3d',
    label: '3D',
    description: 'Models and 3D worlds.',
    engine: 'Three.js',
    available: false,
  },
];

export const DEFAULT_GAME_TYPE: GameTypeId = '2d';

// Badge on options that exist but aren't built yet. Used wherever availability flags are shown.
export const COMING_SOON_LABEL = 'Coming soon';

// ─── Platform Focus ────────────────────────────────────────────────────────────
export const PLATFORM_FOCUS_IDS = ['mobile_first', 'web_first'] as const;
export type PlatformFocusId = (typeof PLATFORM_FOCUS_IDS)[number];

export interface PlatformFocusOption {
  id: PlatformFocusId;
  label: string;
  description: string; // One line under the label (Create Project, Project Settings)
}

export const PLATFORM_FOCUSES: PlatformFocusOption[] = [
  {
    id: 'mobile_first',
    label: 'Mobile first',
    description: 'Designed for phones: touch controls and portrait screens first.',
  },
  {
    id: 'web_first',
    label: 'Web first',
    description: 'Designed for desktop browsers: mouse and keyboard, landscape first.',
  },
];

// What Platform Focus sets up for the game. Read by the Device Preview (Phase 7) and Export
// (Phase 8); listed in Project Settings → Platforms so the choice is easy to understand.
export const PLATFORM_FOCUS_DEFAULTS: Record<
  PlatformFocusId,
  {
    previewOrder: ('phone' | 'desktop')[];
    orientation: 'portrait' | 'landscape';
    controls: 'touch' | 'mouse_keyboard';
    exportTargets: ('web' | 'ios' | 'android')[];
  }
> = {
  mobile_first: {
    previewOrder: ['phone', 'desktop'],
    orientation: 'portrait',
    controls: 'touch',
    exportTargets: ['ios', 'android', 'web'],
  },
  web_first: {
    previewOrder: ['desktop', 'phone'],
    orientation: 'landscape',
    controls: 'mouse_keyboard',
    exportTargets: ['web', 'ios', 'android'],
  },
};

// ─── Game UI profiles ──────────────────────────────────────────────────────────
// The running game (Phase 7) uses the mobile profile on phones and the desktop profile on
// computers. Each project can change its profiles (Project Settings → Platforms); unset values
// come from the defaults for its Platform Focus.
export const UI_PROFILE_IDS = ['mobile', 'desktop'] as const;
export type UiProfileId = (typeof UI_PROFILE_IDS)[number];

export const MOBILE_CONTROL_IDS = ['joystick', 'tap'] as const;
export const DESKTOP_CONTROL_IDS = ['keyboard', 'mouse'] as const;
export const ORIENTATION_IDS = ['portrait', 'landscape'] as const;
export const UI_SIZE_IDS = ['compact', 'standard', 'large'] as const;
export type UiSizeId = (typeof UI_SIZE_IDS)[number];

export interface MobileProfile {
  /** Locked orientation; the other one shows a "rotate your device" screen. */
  orientation: (typeof ORIENTATION_IDS)[number];
  controls: (typeof MOBILE_CONTROL_IDS)[number];
  /** Size of touch controls and the HUD. */
  size: UiSizeId;
  /** Keep the HUD and controls clear of notches and home indicators. */
  safeArea: boolean;
}

export interface DesktopProfile {
  orientation: (typeof ORIENTATION_IDS)[number];
  controls: (typeof DESKTOP_CONTROL_IDS)[number];
  /** Size of the HUD (desktop HUDs are denser). */
  size: UiSizeId;
}

export interface UiProfiles {
  mobile: MobileProfile;
  desktop: DesktopProfile;
}

export const UI_PROFILE_DEFAULTS: Record<PlatformFocusId, UiProfiles> = {
  mobile_first: {
    mobile: { orientation: 'portrait', controls: 'joystick', size: 'large', safeArea: true },
    desktop: { orientation: 'portrait', controls: 'keyboard', size: 'standard' },
  },
  web_first: {
    mobile: { orientation: 'landscape', controls: 'joystick', size: 'standard', safeArea: true },
    desktop: { orientation: 'landscape', controls: 'keyboard', size: 'compact' },
  },
};

// How much each size scales touch controls and the HUD.
export const UI_SIZE_SCALE: Record<UiSizeId, number> = { compact: 0.8, standard: 1, large: 1.3 };

export const UI_PROFILE_TEXT = {
  heading: 'Game UI profiles',
  intro:
    'How the running game adapts to phones and computers. Defaults follow the Platform Focus; change any of them for this project.',
  profiles: { mobile: 'Phones (mobile profile)', desktop: 'Computers (desktop profile)' },
  orientationLabel: 'Orientation',
  controlsLabel: 'Controls',
  sizeLabel: 'Control and HUD size',
  safeAreaLabel: 'Keep clear of notches and home bars',
  useDefault: (value: string) => `Default (${value})`,
  values: {
    portrait: 'Portrait',
    landscape: 'Landscape',
    joystick: 'On-screen joystick',
    tap: 'Tap to move',
    keyboard: 'Keyboard (WASD or arrows)',
    mouse: 'Click to move',
    compact: 'Compact',
    standard: 'Standard',
    large: 'Large',
  },
  reset: 'Use the defaults',
};

// Plain-language labels for the defaults above. Used by Project Settings → Platforms.
export const PLATFORM_DEFAULT_LABELS = {
  previewOrder: 'Preview shows first',
  orientation: 'Default orientation',
  controls: 'Default controls',
  exportTargets: 'Export targets',
  values: {
    phone: 'Phone',
    desktop: 'Desktop',
    portrait: 'Portrait',
    landscape: 'Landscape',
    touch: 'Touch',
    mouse_keyboard: 'Mouse and keyboard',
    web: 'Web',
    ios: 'iOS',
    android: 'Android',
  },
};

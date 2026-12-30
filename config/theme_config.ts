// Theme tokens for the GameCreationSuite UI.
// Each token becomes a CSS variable (`--gcs-<token>`) through src/lib/theme/buildThemeCss.ts. The
// variables are injected by src/app/layout.tsx, and src/app/globals.css maps them to Tailwind
// utilities (e.g. `bg-surface`, `text-accent`).
//
// Color roles:
//   accent : violet, the brand and selection color (selected items, focus, primary buttons)
//   signal : green, used only for "live / active / go" (active nav marker, Generate, success)

export const THEME_MODES = ['light', 'dark'] as const; // Concrete themes applied via data-theme on <html>
export type ThemeMode = (typeof THEME_MODES)[number];

// What the user can pick (Settings → Appearance and the NavRail switcher). A saved choice that
// isn't listed (e.g. the removed "Match system") falls back to the default.
export const THEME_PREFERENCES = ['light', 'dark'] as const satisfies readonly ThemeMode[];
export type ThemePreference = (typeof THEME_PREFERENCES)[number];

export const DEFAULT_THEME_PREFERENCE: ThemePreference = 'dark'; // Used by uiStore.ts and themeInitScript.ts
export const FALLBACK_THEME_MODE: ThemeMode = 'dark'; // The :root colors before the pre-paint script runs

// localStorage key for persisted UI state (theme, accent intensity, density, nav collapsed). Used by src/stores/uiStore.ts and
// the pre-paint script in src/lib/theme/themeInitScript.ts.
export const UI_STORAGE_KEY = 'gcs-ui';

// Attribute set on <html> to select the theme. Used by themeInitScript.ts, ThemeSync.tsx, buildThemeCss.ts.
export const THEME_ATTRIBUTE = 'data-theme';

// Attribute + value set on <html> when the NavRail is collapsed. Must match the `rail-compact`
// variant selector in src/app/globals.css. Used by themeInitScript.ts and UiSync.tsx.
export const NAV_ATTRIBUTE = 'data-nav';
export const NAV_COLLAPSED_VALUE = 'collapsed';

// Color tokens per mode. Keys must match the Tailwind mapping in src/app/globals.css.
export const THEME_COLORS: Record<ThemeMode, Record<string, string>> = {
  dark: {
    bg: '#100E18', // App background (ink violet)
    surface: '#181523', // Panels, nav rail
    'surface-raised': '#201C2D', // Inputs, hovered rows, menus
    'surface-sunken': '#0C0A13', // Wells, code, empty-state areas
    line: '#2E2942', // Hairline borders
    'line-strong': '#463E63', // Borders on hover/focus-adjacent
    fg: '#ECE9F5', // Primary text
    'fg-muted': '#9E98B4', // Secondary text
    'fg-faint': '#6C6684', // Placeholder / disabled text
    accent: '#A07BFF', // Violet: brand, selection, primary
    'accent-strong': '#B79AFF', // Violet hover
    'accent-soft': '#2A2145', // Violet tint backgrounds (selected tile)
    'accent-contrast': '#120B24', // Text on accent fills
    signal: '#3BE8A8', // Green: live/active/go
    'signal-soft': '#11332A', // Green tint backgrounds
    'signal-contrast': '#04140E', // Text on signal fills
    danger: '#FF6B81', // Destructive actions / errors
    'danger-soft': '#3A1622',
    warning: '#FFC15E',
    focus: '#B79AFF', // Focus ring
    overlay: 'rgba(6, 5, 12, 0.72)', // Modal backdrop
    shadow: 'rgba(0, 0, 0, 0.45)', // Elevation shadow color
  },
  light: {
    bg: '#F2F1F7', // App background (cool mist)
    surface: '#FFFFFF',
    'surface-raised': '#F7F6FB',
    'surface-sunken': '#E9E7F2',
    line: '#DEDAEA',
    'line-strong': '#C4BEDA',
    fg: '#1C1830',
    'fg-muted': '#5D5776',
    'fg-faint': '#8A84A2', // Darkened in Phase 10 for 3:1 on every surface
    accent: '#6B42E0',
    'accent-strong': '#5530C8',
    'accent-soft': '#ECE5FF',
    'accent-contrast': '#FFFFFF',
    signal: '#078456', // Darkened in Phase 10 so white text on it reaches 4.5:1
    'signal-soft': '#DDF6EC',
    'signal-contrast': '#FFFFFF',
    danger: '#C42A47', // Darkened in Phase 10 (4.5:1 on danger-soft)
    'danger-soft': '#FCE4E9',
    warning: '#9A6200', // Darkened in Phase 10 (4.5:1 as text)
    focus: '#6B42E0',
    overlay: 'rgba(28, 24, 48, 0.38)',
    shadow: 'rgba(28, 24, 48, 0.14)',
  },
};

// ─── Contrast requirements (Phase 10) ──────────────────────────────────────────
// Every pair below is checked in both themes and every accent strength by
// tests/unit/contrast.test.ts. 4.5 = WCAG AA for body text; 3 = AA for large text and for
// non-text UI (focus rings, icons, the signal marker). Disabled controls are exempt (WCAG), so
// `fg-faint` is only held to 3 where it marks disabled or decorative text.
export const CONTRAST_MIN = { text: 4.5, ui: 3 };
export const CONTRAST_PAIRS: { fg: string; on: string[]; min: keyof typeof CONTRAST_MIN }[] = [
  {
    fg: 'fg',
    on: ['bg', 'surface', 'surface-raised', 'surface-sunken', 'accent-soft'],
    min: 'text',
  },
  { fg: 'fg-muted', on: ['bg', 'surface', 'surface-raised', 'surface-sunken'], min: 'text' },
  { fg: 'fg-faint', on: ['bg', 'surface', 'surface-raised'], min: 'ui' },
  { fg: 'accent', on: ['bg', 'surface', 'surface-raised'], min: 'text' }, // Links, accent labels
  { fg: 'accent', on: ['accent-soft'], min: 'ui' }, // Icons on selected tiles
  { fg: 'accent-contrast', on: ['accent', 'accent-strong'], min: 'text' }, // Primary buttons
  { fg: 'signal-contrast', on: ['signal'], min: 'text' }, // Generate button
  { fg: 'signal', on: ['surface', 'signal-soft'], min: 'ui' }, // Active marker, success bar
  { fg: 'danger', on: ['surface', 'surface-raised', 'danger-soft'], min: 'text' }, // Errors
  { fg: 'warning', on: ['surface', 'surface-raised'], min: 'text' }, // Hints that block an action
  { fg: 'focus', on: ['bg', 'surface', 'surface-raised'], min: 'ui' }, // Focus ring
];

// ─── Accent intensity (Settings → Appearance) ──────────────────────────────────
// How strong the violet accent is. 'standard' uses THEME_COLORS as-is; the others override only
// the accent tokens below. Applied with ACCENT_ATTRIBUTE on <html> (set by themeInitScript.ts
// before paint and kept in sync by UiSync.tsx); buildThemeCss.ts emits the override blocks.
export const ACCENT_INTENSITIES = ['subtle', 'standard', 'vivid'] as const;
export type AccentIntensity = (typeof ACCENT_INTENSITIES)[number];
export const DEFAULT_ACCENT_INTENSITY: AccentIntensity = 'standard';
export const ACCENT_ATTRIBUTE = 'data-accent';

export const ACCENT_COLOR_OVERRIDES: Record<
  Exclude<AccentIntensity, 'standard'>,
  Record<ThemeMode, Record<string, string>>
> = {
  subtle: {
    dark: {
      accent: '#8F80CC', // Dusty violet
      'accent-strong': '#A597DA',
      'accent-soft': '#221E31',
      focus: '#A597DA',
    },
    light: {
      accent: '#6656B0',
      'accent-strong': '#54459A',
      'accent-soft': '#F0EDF8',
      focus: '#6656B0',
    },
  },
  vivid: {
    dark: {
      accent: '#A36BFF', // Saturated electric violet
      'accent-strong': '#BC90FF',
      'accent-soft': '#34215E',
      focus: '#BC90FF',
    },
    light: {
      accent: '#6526F0',
      'accent-strong': '#5010D6',
      'accent-soft': '#E3D6FF',
      focus: '#6526F0',
    },
  },
};

// ─── UI density (Settings → Appearance) ────────────────────────────────────────
// Density changes spacing, control heights, and bar heights; text size stays the same.
// `spacing` feeds Tailwind's --spacing (every p-*, gap-*, h-* utility scales with it). `shell` and
// `dock` override the matching SHELL / DOCK sizes (px) from ui_config.ts and panel_config.ts.
// Applied with DENSITY_ATTRIBUTE on <html>, like the accent.
export const DENSITIES = ['comfortable', 'compact'] as const;
export type Density = (typeof DENSITIES)[number];
export const DEFAULT_DENSITY: Density = 'comfortable';
export const DENSITY_ATTRIBUTE = 'data-density';

export const DENSITY_TOKENS: Record<
  Density,
  { spacing: string; shell: Record<string, number>; dock: Record<string, number> }
> = {
  comfortable: { spacing: '0.25rem', shell: {}, dock: {} },
  compact: {
    spacing: '0.2rem',
    shell: { topBarHeight: 40, railTileHeight: 34 },
    // Not `gap`: dockview reads DOCK.gap from JS (DOCK_THEME), so a CSS override would not apply.
    dock: { tabBarHeight: 30, tabInsetBlock: 4 },
  },
};

// Radii follow hierarchy: bigger containers get bigger radii. Used via Tailwind `rounded-*` mapping in globals.css.
export const THEME_RADII = {
  input: '6px', // Inputs, checkboxes, selects
  control: '8px', // Buttons, tabs
  tile: '10px', // Nav rail tiles
  panel: '12px', // Panels, menus, toasts
  dialog: '14px', // Modals
};

// Fonts: Sora (display: section titles, nav labels, wordmark) and Instrument Sans (body).
// EXCEPTION to the config paradigm: next/font requires its options to be literals written at the
// call site, so the families, weights, and CSS variable names (--font-display-face,
// --font-body-face) live in src/app/fonts.ts. src/app/globals.css maps them to `font-display` / `font-body`.

// Motion durations (ms). Used via CSS variables in globals.css.
export const THEME_MOTION = {
  fast: 120,
  base: 180,
  slow: 260,
};

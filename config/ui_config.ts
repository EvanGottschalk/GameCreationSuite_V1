// UI strings and layout values for the app shell and primitives.

// ─── App shell ─────────────────────────────────────────────────────────────────
// Sizes (px) become CSS variables in src/app/layout.tsx and are used by src/components/shell/*.
export const SHELL = {
  railWidthExpanded: 208, // NavRail width with labels
  railWidthCollapsed: 64, // NavRail width, icons only
  railTileHeight: 40, // Height of each nav tile
  railIconSize: 18, // lucide icon size in the rail
  topBarHeight: 48, // Section header bar height
};

// Shell text and ids. Used by src/components/shell/AppChrome.tsx and the keyboard region cycling.
export const SHELL_TEXT = {
  skipToContent: 'Skip to content', // First Tab stop on every page
};
// id of the <main> element (the skip link's target).
export const MAIN_CONTENT_ID = 'main-content';

// Keyboard: F6 / Shift+F6 move focus between the page's regions (nav, section header, each
// Workspace panel group or the page content), as in desktop apps. Elements marked with
// REGION_ATTRIBUTE are regions; Workspace panel groups are found with DOCK_DOM (panel_config.ts).
// Used by src/components/shell/useRegionCycling.ts.
export const KEYBOARD = {
  regionCycleKey: 'F6',
  regionAttribute: 'data-region',
  // Where focus lands inside a region: the current item, else the first control.
  regionEntrySelectors: [
    '[aria-current="page"]',
    '[role="tab"][aria-selected="true"]',
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
  ],
};

// Text in the NavRail. Used by src/components/shell/NavRail.tsx.
export const NAV_RAIL_TEXT = {
  wordmark: 'GameCreationSuite',
  wordmarkShort: 'GCS',
  navLabel: 'Main sections',
  collapse: 'Collapse sidebar',
  expand: 'Expand sidebar',
};

// Theme switcher text. Used by src/components/shell/ThemeSwitcher.tsx.
export const THEME_SWITCHER_TEXT = {
  groupLabel: 'Color theme',
  options: {
    system: 'Match system',
    light: 'Light',
    dark: 'Dark',
  },
};

// ─── Section text ──────────────────────────────────────────────────────────────
// Used by the Workspace page. Projects text lives in config/projects_config.ts; Settings text in
// config/app_settings_config.ts.
export const SECTION_TEXT = {
  workspace: {
    title: 'Workspace',
  },
};

// ─── Primitives ────────────────────────────────────────────────────────────────
// Used by src/components/ui/Modal.tsx.
export const MODAL_TEXT = {
  close: 'Close dialog',
};

// Used by src/components/ui/Toast.tsx and src/stores/toastStore.ts.
export const TOAST = {
  durationMs: 4200, // Auto-dismiss delay (paused while the pointer or focus is on the toast)
  maxVisible: 4, // Oldest toasts drop off beyond this
  dismiss: 'Dismiss notification',
  regionLabel: 'Notifications',
};

// Undo for destructive actions (Phase 10). The item disappears at once; the real delete runs
// when the toast closes (after `windowMs`, on Dismiss, or when the page is closed). Used by
// src/lib/undo.ts.
export const UNDO = {
  windowMs: 8000,
};
export const UNDO_TEXT = {
  undo: 'Undo',
  restored: 'Restored',
  commitFailed: 'Couldn’t finish deleting',
  commitFailedBody: (reason: string) => `${reason} It has been put back.`,
};

// Used by src/components/ui/Skeleton.tsx (loading placeholders).
export const SKELETON_TEXT = {
  loading: 'Loading…', // Read by screen readers while placeholders show
};

// Shown in place of a page when its data couldn't be loaded (server or database unreachable).
// The body is the error's own message (DATA_ERRORS in data_config.ts). Used by
// src/components/shell/LoadErrorState.tsx.
export const LOAD_ERROR_TEXT = {
  title: 'Couldn’t load your projects',
  retry: 'Try again',
  retrying: 'Trying…',
};

// Used by src/components/ui/Tooltip.tsx.
export const TOOLTIP = {
  openDelayMs: 350,
};

// ─── UI kit page (internal design review) ──────────────────────────────────────
// Used by src/app/ui-kit/page.tsx.
export const UI_KIT_TEXT = {
  title: 'UI kit',
  intro: 'Every base component in both themes. Use the theme switcher in the sidebar to compare.',
  sections: {
    buttons: 'Buttons',
    inputs: 'Inputs',
    selection: 'Checkboxes and select',
    tabs: 'Tabs',
    overlays: 'Dialogs, tooltips, and notifications',
  },
  samples: {
    primary: 'Save changes',
    secondary: 'Duplicate',
    ghost: 'Cancel',
    signal: 'Generate',
    danger: 'Delete project',
    disabled: 'Unavailable',
    iconButton: 'Add reference',
    inputLabel: 'Project name',
    inputPlaceholder: 'e.g. Neon Drift',
    inputHelp: 'Shown on the project card.',
    inputErrorLabel: 'Bundle ID',
    inputErrorValue: 'neon drift',
    inputError: 'Use reverse-domain format, like com.studio.neondrift.',
    textareaLabel: 'Character description',
    textareaPlaceholder: 'A courier who rides a hover-bike through flooded streets…',
    checkboxA: 'Hero portrait.png',
    checkboxB: 'Rooftop chase notes',
    checkboxC: 'Hover-bike turnaround.mp4',
    selectLabel: 'Category',
    selectOptions: ['Character', 'Item', 'Object', 'Setting'],
    tabs: ['Image', 'Video loop', 'Sprite sheet'],
    tabsComingSoon: 'Coming soon',
    tabPanel: 'Output settings for',
    openModal: 'Open dialog',
    modalTitle: 'Delete “Neon Drift”?',
    modalBody: 'This removes the project and all of its assets. You can’t undo this.',
    modalConfirm: 'Delete project',
    modalCancel: 'Keep project',
    tooltipTrigger: 'Hover or focus me',
    tooltipText: 'Tooltips explain icon-only controls.',
    toastButton: 'Show notification',
    toastTitle: 'Image generated',
    toastBody: 'Saved to the asset library.',
  },
};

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

// ─── Section placeholders (Phase 1) ────────────────────────────────────────────
// Used by src/app/workspace|projects|settings/page.tsx until those phases are built.
export const SECTION_TEXT = {
  workspace: {
    title: 'Workspace',
    emptyTitle: 'No project open',
    emptyBody: 'Open a project to arrange its panels here, or start a new one.',
    primaryAction: 'Open a project',
    secondaryAction: 'New project',
  },
  projects: {
    title: 'Projects',
    emptyTitle: 'No projects yet',
    emptyBody:
      'Create your first game project. You can choose 2D or 3D and mobile first or web first.',
    primaryAction: 'New project',
  },
  settings: {
    title: 'Settings',
    intro: 'These settings apply to the whole app. Project settings live inside each project.',
    appearanceTitle: 'Appearance',
    themeLabel: 'Theme',
    themeHelp: 'Match system follows your device setting.',
  },
};

// Notice shown when a button leads to a section that isn't built yet. Used by section pages.
export const COMING_SOON_TOAST = {
  title: 'Not built yet',
  body: 'Projects arrive in Phase 3.',
};

// ─── Primitives ────────────────────────────────────────────────────────────────
// Used by src/components/ui/Modal.tsx.
export const MODAL_TEXT = {
  close: 'Close dialog',
};

// Used by src/components/ui/Toast.tsx and src/stores/toastStore.ts.
export const TOAST = {
  durationMs: 4200, // Auto-dismiss delay
  maxVisible: 4, // Oldest toasts drop off beyond this
  dismiss: 'Dismiss notification',
  regionLabel: 'Notifications',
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

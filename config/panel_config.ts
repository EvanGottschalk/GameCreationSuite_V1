// Workspace panels, built-in layout presets, and Workspace toolbar text.
// Used by src/features/workspace/*.
import type { BuiltInContextMenuItem, DockviewTheme } from 'dockview-react';

// ─── Panel types ───────────────────────────────────────────────────────────────
// Each panel type appears at most once in a layout, so its id is also its dockview panel id.
export const PANEL_IDS = [
  'referenceBoard',
  'generation',
  'assetLibrary',
  'preview',
  'inspector',
  'categoryGuide',
  'devicePreview',
] as const;
export type PanelId = (typeof PANEL_IDS)[number];

// Icon keys are mapped to lucide icons in src/features/workspace/panelIcons.ts.
export type PanelIconKey =
  | 'referenceBoard'
  | 'generation'
  | 'assetLibrary'
  | 'preview'
  | 'inspector'
  | 'categoryGuide'
  | 'devicePreview';

export interface PanelMeta {
  title: string; // Tab title and Window menu label
  icon: PanelIconKey;
  purpose: string; // One line shown in the placeholder body
  arrives?: string; // Placeholder panels only: when the real panel is built
  minWidth: number; // px
  minHeight: number; // px
}

export const PANELS: Record<PanelId, PanelMeta> = {
  referenceBoard: {
    title: 'Reference Board',
    icon: 'referenceBoard',
    purpose: 'Notes, images, and videos to guide generation. Tick the ones to use.',
    minWidth: 220,
    minHeight: 160,
  },
  generation: {
    title: 'Generation',
    icon: 'generation',
    purpose: 'Describe what to make, pick a category and model, then generate.',
    minWidth: 280,
    minHeight: 200,
  },
  assetLibrary: {
    title: 'Asset Library',
    icon: 'assetLibrary',
    purpose: 'Every asset in the project, filterable by category, tag, and type.',
    minWidth: 220,
    minHeight: 160,
  },
  preview: {
    title: 'Preview',
    icon: 'preview',
    purpose: 'A large view of the selected or newly generated asset.',
    minWidth: 240,
    minHeight: 160,
  },
  inspector: {
    title: 'Inspector',
    icon: 'inspector',
    purpose: 'Details, tags, and history of the selected asset.',
    minWidth: 200,
    minHeight: 140,
  },
  categoryGuide: {
    title: 'Category Guide',
    icon: 'categoryGuide',
    purpose: 'How the AI reads each category. Edit the descriptions per project.',
    minWidth: 200,
    minHeight: 140,
  },
  devicePreview: {
    title: 'Device Preview',
    icon: 'devicePreview',
    purpose: 'Play the game on an on-screen phone and desktop window.',
    minWidth: 320,
    minHeight: 240,
  },
};

// Extra line the Generation placeholder shows when a preset opens it in Promotional mode.
export const GENERATION_MODE_TEXT = {
  game: 'Mode: game asset',
  promo: 'Mode: promotional',
};
export type GenerationMode = keyof typeof GENERATION_MODE_TEXT;

// ─── Built-in layout presets ───────────────────────────────────────────────────
// A preset is built step by step. Each step adds one panel, placed relative to an earlier panel.
// `widthRatio` / `heightRatio` size a group as a share of the whole dock (0–1). Sizes are set
// left to right after all panels exist, so give every column in a row a ratio (summing to 1).
// `inactive` adds the panel as a background tab.
export type PresetDirection = 'left' | 'right' | 'above' | 'below' | 'within';

export interface PresetStep {
  panel: PanelId;
  ref?: PanelId;
  direction?: PresetDirection;
  widthRatio?: number;
  heightRatio?: number;
  inactive?: boolean;
  params?: { mode?: GenerationMode };
}

export interface BuiltInPreset {
  id: string;
  name: string;
  description: string; // Shown under the name in the Layout menu
  steps: PresetStep[];
}

export const BUILT_IN_PRESETS: BuiltInPreset[] = [
  {
    id: 'generate',
    name: 'Generate',
    description: 'References, generation, and preview side by side',
    steps: [
      { panel: 'referenceBoard', widthRatio: 0.28 },
      { panel: 'categoryGuide', ref: 'referenceBoard', direction: 'within', inactive: true },
      { panel: 'generation', ref: 'referenceBoard', direction: 'right', widthRatio: 0.42 },
      { panel: 'preview', ref: 'generation', direction: 'right', widthRatio: 0.3 },
    ],
  },
  {
    id: 'review',
    name: 'Review',
    description: 'Browse the library and inspect assets',
    steps: [
      { panel: 'assetLibrary', widthRatio: 0.28 },
      { panel: 'preview', ref: 'assetLibrary', direction: 'right', widthRatio: 0.48 },
      { panel: 'inspector', ref: 'preview', direction: 'right', widthRatio: 0.24 },
    ],
  },
  {
    id: 'minimal',
    name: 'Minimal',
    description: 'Just the Generation panel',
    steps: [{ panel: 'generation' }],
  },
  {
    id: 'playtest',
    name: 'Playtest',
    description: 'Run the game next to your assets',
    steps: [
      { panel: 'devicePreview', widthRatio: 0.72 },
      { panel: 'assetLibrary', ref: 'devicePreview', direction: 'right', widthRatio: 0.28 },
      { panel: 'inspector', ref: 'assetLibrary', direction: 'below', heightRatio: 0.4 },
    ],
  },
  {
    id: 'promote',
    name: 'Promote',
    description: 'Make ads and store art from your game assets',
    steps: [
      { panel: 'referenceBoard', widthRatio: 0.26 },
      {
        panel: 'generation',
        ref: 'referenceBoard',
        direction: 'right',
        widthRatio: 0.4,
        params: { mode: 'promo' },
      },
      { panel: 'preview', ref: 'generation', direction: 'right', widthRatio: 0.34 },
    ],
  },
];

// Preset used on first visit, until the user picks another default.
export const FACTORY_DEFAULT_PRESET_ID = 'generate';

// A panel opened from the Window menu docks on the right edge at this share of the width (0–1).
export const NEW_PANEL_WIDTH_RATIO = 0.25;

// Right-click menu on a panel tab (dockview built-in actions, in order).
export const TAB_CONTEXT_MENU: BuiltInContextMenuItem[] = [
  'float',
  'maximize',
  'separator',
  'closeOthers',
  'close',
];

// ─── Small screens (Phase 10) ──────────────────────────────────────────────────
// Below this width the dock is replaced by one panel at a time with a tab strip, because docking
// isn't practical on phones and narrow tablets. Matched with window.matchMedia.
export const COMPACT_WORKSPACE_QUERY = '(max-width: 1023.98px)';
// Tab order of the single-panel view: the generate loop first, then review, then the rest.
export const COMPACT_PANEL_ORDER: readonly PanelId[] = [
  'referenceBoard',
  'generation',
  'preview',
  'assetLibrary',
  'inspector',
  'devicePreview',
  'categoryGuide',
];
// Panel shown first in the single-panel view (until the user picks another; remembered per browser).
export const COMPACT_DEFAULT_PANEL: PanelId = 'generation';

// ─── Persistence ───────────────────────────────────────────────────────────────
// Saved-state name for the current layout and user presets (in the database since Phase 9).
export const WORKSPACE_STORAGE_KEY = 'gcs-workspace';
// Bump when the stored shape changes; older stored data is then discarded.
export const WORKSPACE_STORAGE_VERSION = 1;
// Wait this long after the last layout change before saving it (ms).
export const LAYOUT_AUTOSAVE_DELAY_MS = 300;
// Split proportions are rounded to this step when deciding whether the layout differs from its
// preset, so tiny drags and window resizes don't mark it as modified (0–1).
export const LAYOUT_SIGNATURE_RATIO_STEP = 0.02;
// Longest allowed preset name.
export const PRESET_NAME_MAX_LENGTH = 40;
// Prefix for the ids of presets the user saves.
export const USER_PRESET_ID_PREFIX = 'user-';

// ─── Dock look ─────────────────────────────────────────────────────────────────
// Sizes (px) become --gcs-dock-* CSS variables (src/lib/theme/buildThemeCss.ts) used by the
// .gcs-dock theme in src/app/globals.css. `gap` is also passed to dockview itself.
export const DOCK = {
  gap: 6, // Space between panel groups
  tabBarHeight: 36,
  tabFontSize: 13,
  tabInsetBlock: 5, // Space above and below each tab inside the tab bar
  tabInsetInline: 2, // Space between neighbouring tabs
  tabBarPaddingInline: 4,
  closeIconSize: 10,
  floatingTitlebarHeight: 14,
  edgeDropStrip: 8, // Drop zone along the dock's outer edges while dragging
  menuPadding: 6, // Tab right-click menu (matches the app's dropdown menus)
  menuItemHeight: 32,
  menuItemPaddingInline: 10,
};
// Unitless dock values, also --gcs-dock-* variables.
export const DOCK_UNITLESS = {
  overlayZIndex: 40, // Drag overlays and floating panels; below menus (z-50) and dialogs
  draggingOpacity: 0.6, // Opacity of a floating panel while it is dragged
};
// dockview's own class names, for keyboard focus moves (src/components/shell/useRegionCycling.ts):
// each panel group, and the group's focusable tab (dockview keeps one tab per group at tabindex 0).
export const DOCK_DOM = {
  group: '.dv-groupview',
  focusableTab: '.dv-tab[tabindex="0"]',
};
// The dockview theme. Its class is styled in src/app/globals.css (.gcs-dock) from --gcs-* tokens.
export const DOCK_THEME: DockviewTheme = {
  name: 'gcs',
  className: 'gcs-dock',
  gap: DOCK.gap,
  dndOverlayMounting: 'absolute',
  dndPanelOverlay: 'group',
  dndTabIndicator: 'line',
  dndOverlayBorder: '2px solid var(--gcs-accent)',
};

// ─── Text ──────────────────────────────────────────────────────────────────────
export const WORKSPACE_TEXT = {
  toolbarLabel: 'Workspace controls',
  windowMenu: 'Window',
  windowMenuHint: 'Show or hide panels',
  layoutMenu: 'Layout',
  layoutMenuCurrent: 'Layout:',
  layoutModified: 'modified',
  builtInGroup: 'Built-in',
  userGroup: 'Your presets',
  defaultBadge: 'Default',
  saveAs: 'Save layout as…',
  update: 'Save changes to this preset',
  rename: 'Rename preset…',
  delete: 'Delete preset…',
  setDefault: 'Use as default',
  reset: 'Reset to preset',
  manage: 'Manage layouts…', // Opens Settings → Workspace
  // Watermark shown when every panel is closed.
  emptyTitle: 'All panels are closed',
  emptyBody: 'Open one from the Window menu, or reset the layout.',
  emptyAction: 'Reset layout',
  // Placeholder panel footer.
  placeholderNote: 'Placeholder',
  // Single-panel view on small screens.
  compactTabsLabel: 'Panels',
};

export const PRESET_DIALOG_TEXT = {
  saveTitle: 'Save layout as a preset',
  renameTitle: 'Rename preset',
  nameLabel: 'Preset name',
  namePlaceholder: 'e.g. Character sprint',
  nameHelp: 'Saves which panels are open, where they sit, and their sizes.',
  nameRequired: 'Enter a name.',
  nameTaken: 'A preset with this name already exists.',
  save: 'Save preset',
  rename: 'Rename',
  cancel: 'Cancel',
  deleteTitle: (name: string) => `Delete “${name}”?`,
  deleteBody: 'The preset is removed. Your current layout stays as it is.',
  deleteConfirm: 'Delete preset',
};

export const PRESET_TOAST_TEXT = {
  saved: 'Preset saved',
  updated: 'Preset updated',
  renamed: 'Preset renamed',
  deleted: 'Preset deleted',
  defaultSet: 'Default layout set',
  restoreFailed: 'Saved layout could not be restored',
  restoreFailedBody: 'The default layout was loaded instead.',
};

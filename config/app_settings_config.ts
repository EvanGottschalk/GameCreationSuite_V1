// App Settings (/settings): sections, options, storage, and all text.
// Used by src/features/settings/* and src/stores/appSettingsStore.ts.
//
// Where each setting is stored:
//   Appearance (theme, accent intensity, density) → src/stores/uiStore.ts (key UI_STORAGE_KEY), because
//     the pre-paint script reads them. Options and defaults: config/theme_config.ts.
//   Workspace (default layout, saved layouts)    → src/features/workspace/layoutStore.ts.
//   AI providers (default model per output type)   → src/stores/appSettingsStore.ts (key below).
// All of it is localStorage until Phase 9 moves it to the database.

// The import attribute lets Node (Playwright loads config files directly) read JSON as ESM.
import packageJson from '../package.json' with { type: 'json' };
import type { AccentIntensity, Density } from './theme_config';
import { ASSETS_STORAGE_KEY, FILE_STORAGE_DIR, SELECTION_STORAGE_KEY } from './assets_config';
import { GENERATION_STORAGE_KEY } from './generation_config';
import { WORKSPACE_STORAGE_KEY } from './panel_config';
import { AD_COMPOSER_STORAGE_KEY } from './promo_config';
import { ACTIVE_PROJECT_STORAGE_KEY, PROJECTS_STORAGE_KEY } from './projects_config';
import { UI_STORAGE_KEY } from './theme_config';

// ─── Storage ───────────────────────────────────────────────────────────────────
export const APP_SETTINGS_STORAGE_KEY = 'gcs-app-settings';
export const APP_SETTINGS_STORAGE_VERSION = 1;

// ─── Sections ──────────────────────────────────────────────────────────────────
export const SETTINGS_SECTION_IDS = [
  'appearance',
  'workspace',
  'providers',
  'storage',
  'about',
] as const;
export type SettingsSectionId = (typeof SETTINGS_SECTION_IDS)[number];
export const DEFAULT_SETTINGS_SECTION: SettingsSectionId = 'appearance';
// Opened by the Workspace Layout menu's "Manage layouts…".
export const WORKSPACE_SETTINGS_SECTION: SettingsSectionId = 'workspace';

// `/settings?section=<id>` opens a section directly (e.g. from the Workspace Layout menu).
// The param name and settingsRoute() live in config/routes_config.ts.
export { SETTINGS_SECTION_PARAM } from './routes_config';

// ─── Storage & usage ───────────────────────────────────────────────────────────
// Groups of localStorage keys shown in Settings → Storage. Every key the app writes belongs to one.
export const STORAGE_AREAS = [
  {
    id: 'projects',
    label: 'Projects, assets, and generations',
    keys: [
      PROJECTS_STORAGE_KEY,
      ACTIVE_PROJECT_STORAGE_KEY,
      ASSETS_STORAGE_KEY,
      SELECTION_STORAGE_KEY,
      GENERATION_STORAGE_KEY,
      AD_COMPOSER_STORAGE_KEY,
    ],
  },
  { id: 'layouts', label: 'Workspace layouts', keys: [WORKSPACE_STORAGE_KEY] },
  { id: 'settings', label: 'App settings', keys: [UI_STORAGE_KEY, APP_SETTINGS_STORAGE_KEY] },
] as const;
export type StorageAreaId = (typeof STORAGE_AREAS)[number]['id'];

// Browsers allow about 5 MB of localStorage per site. Used for the usage meter.
export const LOCAL_STORAGE_BUDGET_BYTES = 5 * 1024 * 1024;
// The meter turns to the warning color above this share of the budget.
export const STORAGE_WARNING_RATIO = 0.8;
export const BYTE_UNITS = ['B', 'KB', 'MB'] as const;

// ─── About ─────────────────────────────────────────────────────────────────────
export const APP_VERSION: string = packageJson.version;
export const BUILT_WITH = ['Next.js', 'React', 'dockview', 'Tailwind CSS', 'fal.ai'];

// ─── Text ──────────────────────────────────────────────────────────────────────
export const APP_SETTINGS_TEXT = {
  title: 'Settings',
  intro: 'These settings apply to the whole app and save as you change them.',
  projectSettingsHint: 'Settings for a single project are in its ⋯ menu on the Projects page.',
  sectionsLabel: 'Settings sections',
  sections: {
    appearance: 'Appearance',
    workspace: 'Workspace',
    providers: 'AI providers',
    storage: 'Storage',
    about: 'About',
  } satisfies Record<SettingsSectionId, string>,

  appearance: {
    themeLabel: 'Theme',
    themeHelp: 'Match system follows your device setting.',
    accentLabel: 'Accent strength',
    accentHelp: 'How strongly selections, focus rings, and primary buttons stand out.',
    accentGroupLabel: 'Accent strength',
    accentOptions: {
      subtle: 'Subtle',
      standard: 'Standard',
      vivid: 'Vivid',
    } satisfies Record<AccentIntensity, string>,
    densityLabel: 'Density',
    densityHelp: 'Compact fits more on screen by tightening spacing. Text stays the same size.',
    densityGroupLabel: 'Density',
    densityOptions: {
      comfortable: 'Comfortable',
      compact: 'Compact',
    } satisfies Record<Density, string>,
    previewLabel: 'Preview',
    previewSelected: 'Selected item',
    previewItem: 'Other item',
    previewFocused: 'Focused',
    previewPrimary: 'Primary action',
    reset: 'Reset appearance',
    resetHelp: 'Restores the default theme, accent strength, and density.',
    resetAction: 'Reset',
    resetDone: 'Appearance reset',
  },

  workspace: {
    defaultLabel: 'Default layout',
    defaultHelp: 'Used the first time you open the Workspace and when you reset an empty layout.',
    presetsHeading: 'Layouts',
    presetsHelp:
      'Layouts are shared by every project. To switch layouts or save a new one, use the Layout menu in the Workspace.',
    defaultBadge: 'Default',
    inUseBadge: 'In use',
    rename: (name: string) => `Rename ${name}`,
    delete: (name: string) => `Delete ${name}`,
    noUserPresets: 'You haven’t saved any layouts yet.',
    openWorkspace: 'Open Workspace',
  },

  providers: {
    keysNote:
      'API keys are kept on the server in the .env file and are never sent to the browser. After changing .env, restart the server.',
    checking: 'Checking…',
    keyFound: 'Key found',
    keyMissing: 'No key',
    checkFailed: 'Couldn’t check',
    checkFailedBody: 'The server didn’t answer. Make sure it’s running, then check again.',
    checkAgain: 'Check again',
    missingBody: (envKeys: string[]) =>
      `Add ${envKeys.join(' and ')} to your .env file, then restart the server.`,
    foundBody: (envKeys: string[]) =>
      `${envKeys.join(' and ')} ${envKeys.length === 1 ? 'is' : 'are'} set. ${
        envKeys.length === 1 ? 'It’s' : 'They’re'
      } checked with the provider the first time you generate.`,
    comingSoonBody: 'Used from a later update.',
    modelsHeading: 'Default models',
    modelsHelp: 'Used for new generations unless a project picks its own model.',
    modelLabel: (outputType: string) => `${outputType} model`,
    referencesSupported: 'Accepts reference images.',
    noModels: 'No models yet.',
    upcomingTypes: 'More output types',
    resetModels: 'Use recommended models',
    modelsReset: 'Default models restored',
  },

  storage: {
    intro:
      'Projects, layouts, and settings are saved in this browser for now. Clearing your browser data removes them.',
    usageLabel: 'Space used in this browser',
    usageOf: (used: string, budget: string) => `${used} of about ${budget}`,
    areaCount: {
      projects: (n: number) => (n === 1 ? '1 project' : `${n} projects`),
      layouts: (n: number) => (n === 1 ? '1 saved layout' : `${n} saved layouts`),
      settings: () => 'Appearance and model choices',
    } satisfies Record<StorageAreaId, (n: number) => string>,
    filesLabel: 'Uploaded files',
    filesHelp: `Images and videos are saved on the server (in ${FILE_STORAGE_DIR} during development), not in the browser, so they don’t count toward the limit above.`,
    resetHeading: 'Reset',
    resetLayouts: 'Reset workspace layouts',
    resetLayoutsHelp: 'Deletes your saved layouts and goes back to the built-in default.',
    resetLayoutsTitle: 'Reset workspace layouts?',
    resetLayoutsBody:
      'Your saved layouts are deleted and the Workspace opens with the built-in default layout. Projects aren’t affected.',
    resetLayoutsConfirm: 'Reset layouts',
    resetLayoutsDone: 'Workspace layouts reset',
    resetSettings: 'Reset app settings',
    resetSettingsHelp: 'Restores appearance and default models. Projects and layouts stay.',
    resetSettingsTitle: 'Reset app settings?',
    resetSettingsBody:
      'Theme, accent strength, density, and default models go back to their defaults.',
    resetSettingsConfirm: 'Reset settings',
    resetSettingsDone: 'App settings reset',
    cancel: 'Cancel',
  },

  about: {
    description:
      'Create video games for web and mobile, with AI-generated characters, items, objects, settings, and promotional materials.',
    versionLabel: 'Version',
    modeLabel: 'Mode',
    modes: { development: 'Development', production: 'Production', test: 'Test' } as Record<
      string,
      string
    >,
    dataLabel: 'Data',
    dataValue: 'Saved in this browser',
    builtWithLabel: 'Built with',
  },
};

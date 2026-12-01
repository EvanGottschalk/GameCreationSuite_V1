// App Settings (/settings): sections, options, storage, and all text.
// Used by src/features/settings/* and src/stores/appSettingsStore.ts.
//
// Where each setting is stored:
//   Appearance (theme, accent intensity, density) → src/stores/uiStore.ts (key UI_STORAGE_KEY), because
//     the pre-paint script reads them. Options and defaults: config/theme_config.ts.
//   Workspace (default layout, saved layouts)    → src/features/workspace/layoutStore.ts.
//   AI providers (default model per output type)   → src/stores/appSettingsStore.ts (key below).
// Appearance stays in this browser's localStorage. Since Phase 9 the others are saved in the
// database (config/data_config.ts → SYNCED_DOCUMENTS), so they're the same in every browser.

// The import attribute lets Node (Playwright loads config files directly) read JSON as ESM.
import packageJson from '../package.json' with { type: 'json' };
import type { AccentIntensity, Density } from './theme_config';
import { FILE_STORAGE_DIR } from './assets_config';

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
// Settings → Storage reads what's saved on the server and today's usage from this route (Phase 9).
export const STORAGE_STATUS_ROUTE = '/api/storage';
// A usage meter turns to the warning color above this share of its daily limit.
export const STORAGE_WARNING_RATIO = 0.8;
export const BYTE_UNITS = ['B', 'KB', 'MB', 'GB'] as const;

// ─── About ─────────────────────────────────────────────────────────────────────
export const APP_VERSION: string = packageJson.version;
export const BUILT_WITH = [
  'Next.js',
  'React',
  'dockview',
  'Tailwind CSS',
  'Prisma',
  'Neon Postgres',
  'Cloudflare R2',
  'fal.ai',
];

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
      'Projects, assets, layouts, and model choices are saved in the database, so every browser shows the same. Appearance (theme, accent, density) is kept per browser.',
    savedHeading: 'Saved',
    projectsLabel: 'Projects',
    projectsCount: (projects: number, archived: number) =>
      `${projects} ${projects === 1 ? 'project' : 'projects'}` +
      (archived ? `, ${archived} archived` : ''),
    assetsLabel: 'Assets',
    assetsCount: (n: number) => (n === 1 ? '1 asset' : `${n} assets`),
    layoutsLabel: 'Saved layouts',
    layoutsCount: (n: number) => (n === 1 ? '1 layout' : `${n} layouts`),
    stateLabel: 'Panels, ticks, and generation threads',
    filesLabel: 'Files',
    filesWhere: {
      r2: 'Images and videos are kept in Cloudflare R2.',
      disk: `Images and videos are kept on this computer, in ${FILE_STORAGE_DIR}. Set the R2 values in .env to keep them in Cloudflare R2.`,
    },
    usageHeading: 'Usage in the last 24 hours',
    usageHelp:
      'Requests over a limit are refused before they reach a provider, so they cost nothing. The limits are in config/data_config.ts.',
    usageOf: (used: number, limit: number) => `${used} of ${limit}`,
    loading: 'Loading…',
    statusFailed: 'Couldn’t read storage details from the server.',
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
    dataValue: 'Saved in the database (appearance in this browser)',
    builtWithLabel: 'Built with',
  },
};

// Phase 9: the database, synced UI state, file storage on Cloudflare R2, usage limits, and the
// access password for deployed sites.

import { APP_SETTINGS_STORAGE_KEY } from './app_settings_config';
import { SELECTION_STORAGE_KEY } from './assets_config';
import { DEVICE_PREVIEW_STORAGE_KEY } from './game_config';
import { GENERATION_STORAGE_KEY } from './generation_config';
import { WORKSPACE_STORAGE_KEY } from './panel_config';
import { AD_COMPOSER_STORAGE_KEY } from './promo_config';
import { ROUTES } from './routes_config';

// ─── Owner ──────────────────────────────────────────────────────────────────
// V1 has one user and no login. Every row carries this owner id, so accounts can be added later.
export const OWNER_ID = 'owner';

// End-to-end tests only: when the server runs with E2E_OWNER_COOKIE=1, this cookie picks the owner,
// so parallel tests each get an empty database. Ignored otherwise.
export const TEST_OWNER_COOKIE = 'gcs-test-owner';
export const TEST_OWNER_ENV = 'E2E_OWNER_COOKIE';
export const TEST_OWNER_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

// ─── API routes ─────────────────────────────────────────────────────────────
export const PROJECTS_ROUTE = '/api/projects'; // GET, POST; /<id> GET, PATCH, DELETE; /<id>/duplicate POST
export const ASSETS_ROUTE = '/api/assets'; // GET, POST (one or many); /<id> PATCH; /delete POST { ids }
export const STATE_ROUTE = '/api/state'; // /<name> GET, PUT, DELETE
export const IMPORT_ROUTE = '/api/import'; // POST: move this browser's data into an empty database

export const projectRoute = (id: string) => `${PROJECTS_ROUTE}/${encodeURIComponent(id)}`;
export const assetRoute = (id: string) => `${ASSETS_ROUTE}/${encodeURIComponent(id)}`;
export const stateRoute = (name: string) => `${STATE_ROUTE}/${encodeURIComponent(name)}`;
export const ASSETS_DELETE_ROUTE = `${ASSETS_ROUTE}/delete`;
export const duplicateProjectRoute = (id: string) => `${projectRoute(id)}/duplicate`;

// ─── Database ───────────────────────────────────────────────────────────────
// Connections per server instance. Neon's pooled URL handles the fan-out; `prisma dev` (local)
// accepts a few at a time.
export const DB_POOL_MAX = 5;

// Saving requests up to this size are sent with `keepalive`, so they still reach the server when
// the user leaves the page right after a change (browsers cap keepalive bodies at 64 KB in total).
export const KEEPALIVE_MAX_BYTES = 48 * 1024;

// ─── Synced UI state ────────────────────────────────────────────────────────
// Stores saved as one document each in the database, so they're the same in every browser.
// Appearance (theme, accent, density) and the last-open project stay per browser: appearance is
// read before the page paints, and each device can show its own.
export const SYNCED_DOCUMENTS = [
  WORKSPACE_STORAGE_KEY,
  APP_SETTINGS_STORAGE_KEY,
  GENERATION_STORAGE_KEY,
  SELECTION_STORAGE_KEY,
  DEVICE_PREVIEW_STORAGE_KEY,
  AD_COMPOSER_STORAGE_KEY,
] as const;
export type SyncedDocumentName = (typeof SYNCED_DOCUMENTS)[number];

// Largest document the server accepts (the generation threads are the biggest).
export const DOCUMENT_MAX_BYTES = 2 * 1024 * 1024;
// Changes are saved this long after the last one, so dragging a panel doesn't send every step.
export const DOCUMENT_SAVE_DEBOUNCE_MS = 400;
// A save that failed (server or database unreachable) is tried again after this long (ms).
export const DOCUMENT_SAVE_RETRY_MS = 5000;
// Toasts for saved state (layouts, settings, generation threads). Each shows once per problem.
// Used by src/lib/data/serverStorage.ts.
export const SAVED_STATE_TOAST_TEXT = {
  loadFailed: 'Couldn’t load your saved layouts and settings',
  loadFailedBody: 'Defaults are showing, and changes won’t be saved. Reload the page to try again.',
  saveFailed: 'Couldn’t save your changes',
  saveFailedBody: 'Trying again in a few seconds. Keep this page open.',
  saved: 'Changes saved',
};

// ─── Moving browser data into the database ─────────────────────────────────
// Phases 3–8 kept projects, assets, and UI state in localStorage. The first time this browser
// opens the app with an empty database, that data is copied in (files too: from the local disk to
// R2 when R2 is set up). The browser copy is kept, and this key records that it was moved.
export const LOCAL_IMPORT_MARK_KEY = 'gcs-imported';

export const IMPORT_TEXT = {
  doneTitle: (projects: number, assets: number) =>
    `Moved ${projects} project${projects === 1 ? '' : 's'} and ${assets} asset${assets === 1 ? '' : 's'} to the database`,
  doneBody: 'They now open in any browser. This browser’s old copy was left in place, untouched.',
  failedTitle: 'Couldn’t move this browser’s projects to the database',
  failedBody: 'Nothing was changed. Reload the page to try again.',
  filesMissing: (count: number) =>
    `${count} file${count === 1 ? ' wasn’t' : 's weren’t'} found on this computer and ${count === 1 ? 'is' : 'are'} missing.`,
};

// ─── Errors from the data routes ────────────────────────────────────────────
export const DATA_ERRORS = {
  badRequest: 'The request wasn’t valid.',
  notFound: 'That item no longer exists. Reload the page to see the latest.',
  tooLarge: 'That’s too much to save at once.',
  unknownDocument: 'Unknown saved state.',
  notConfigured:
    'The database isn’t set up. Add DATABASE_URL to .env (see .env.example), then restart the server.',
  unavailable: 'The database didn’t answer. Check the connection and try again.',
  network: 'Couldn’t reach the server. Check your connection and try again.',
  importNotEmpty: 'The database already has projects, so nothing was imported.',
  fileMissing: 'The uploaded file wasn’t found. Upload it again.',
  fileInUse: 'Another asset still uses this file.',
};

// ─── Usage limits (cost guards) ─────────────────────────────────────────────
// Counted on the server per owner, across every server instance (UsageEvent table). A request over
// a limit gets HTTP 429 and this message, and nothing is sent to the provider.
export const USAGE_KINDS = ['generate', 'copy', 'upload'] as const;
export type UsageKind = (typeof USAGE_KINDS)[number];

export const USAGE_LIMITS: Record<UsageKind, { perMinute: number; perDay: number }> = {
  generate: { perMinute: 10, perDay: 300 },
  copy: { perMinute: 15, perDay: 500 },
  upload: { perMinute: 60, perDay: 2000 },
};

export const USAGE_LABELS: Record<UsageKind, string> = {
  generate: 'generations',
  copy: 'Claude requests',
  upload: 'uploads',
};

export const USAGE_ERRORS = {
  perMinute: (kind: UsageKind, limit: number) =>
    `Too many ${USAGE_LABELS[kind]} at once (limit ${limit} a minute). Wait a minute and try again.`,
  perDay: (kind: UsageKind, limit: number) =>
    `Today’s limit of ${limit} ${USAGE_LABELS[kind]} is reached. It resets 24 hours after the first one. The limits are in config/data_config.ts.`,
};

// ─── File storage (Cloudflare R2) ───────────────────────────────────────────
// Used when the R2 values in .env are set; otherwise files stay on the local disk
// (assets_config FILE_STORAGE_DIR). FILE_STORAGE=disk forces the disk (used by e2e tests).
export const FILE_STORAGE_ENV = 'FILE_STORAGE';
export const r2Endpoint = (accountId: string) => `https://${accountId}.r2.cloudflarestorage.com`;
export const R2_REGION = 'auto';
// How long a signed upload or download link works.
export const SIGNED_UPLOAD_TTL_SECONDS = 15 * 60;
export const SIGNED_DOWNLOAD_TTL_SECONDS = 60 * 60;
// The browser may reuse a download redirect for a little less than the link's lifetime.
export const DOWNLOAD_REDIRECT_CACHE_CONTROL = 'private, max-age=3300';
// The bucket's CORS policy, for reference: paste it in the Cloudflare dashboard (R2 → the bucket →
// Settings → CORS policy). Browsers upload straight to R2 and read files from it (canvas drawing
// needs CORS). Every link is signed for one file, so any origin is allowed.
export const R2_CORS_RULES = [
  {
    AllowedOrigins: ['*'],
    AllowedMethods: ['GET', 'HEAD', 'PUT'],
    AllowedHeaders: ['*'],
    ExposeHeaders: ['Content-Length', 'Content-Range', 'Content-Type', 'ETag'],
    MaxAgeSeconds: 3600,
  },
];
// Uploads to the local disk (development) go to this route, with a signed token in the URL.
export const LOCAL_UPLOAD_ROUTE = '/api/uploads/local';
export const UPLOAD_TOKEN_PARAM = 'token';

// ─── Access password (deployed sites) ───────────────────────────────────────
// When APP_PASSWORD is set, every page and API asks for it once per browser (a cookie that lasts
// ACCESS_COOKIE_MAX_AGE_SECONDS). Unset (local development), the app is open.
export const ACCESS_PASSWORD_ENV = 'APP_PASSWORD';
export const ACCESS_COOKIE = 'gcs-access';
export const ACCESS_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;
export const ACCESS_SIGNING_LABEL = 'gcs-access-v1';
export const UNLOCK_ROUTE = ROUTES.unlock;
export const UNLOCK_API_ROUTE = '/api/unlock';
export const UNLOCK_NEXT_PARAM = 'next';
// Paths the gate never blocks: the unlock page and its API, Next's own files, and public files.
export const ACCESS_OPEN_PREFIXES = [
  UNLOCK_ROUTE,
  UNLOCK_API_ROUTE,
  '/_next/',
  '/favicon',
  '/icon', // Tab icon (src/app/icon.tsx)
  '/apple-icon', // Home-screen icon (src/app/apple-icon.tsx)
  '/game-runtime/',
];
export const UNLOCK_TEXT = {
  title: 'Enter the password',
  body: 'This GameCreationSuite is private. Enter the password it was set up with.',
  label: 'Password',
  submit: 'Unlock',
  checking: 'Checking…',
  wrong: 'That password isn’t right.',
  failed: 'Couldn’t check the password. Try again.',
  locked: 'Enter the password first.',
};

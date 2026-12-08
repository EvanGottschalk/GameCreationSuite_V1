// Assets: storage, upload rules, file routes, and all text for the Reference Board, Asset Library,
// Preview, Inspector, and Category Guide panels.
// Used by src/features/assets/*, src/lib/schemas/asset.ts, src/lib/repositories/*Asset*,
// src/lib/files/*, src/lib/server/storage/*, and src/app/api/{uploads,files}.

// ─── Storage ───────────────────────────────────────────────────────────────────
// Asset records live in the database (Phase 9; config/data_config.ts). This localStorage key held
// them in Phases 5–8 and is read once to move them in. Files live in a StorageService: Cloudflare
// R2 when it's set up, otherwise the local disk (FILE_STORAGE_DIR).
export const ASSETS_STORAGE_KEY = 'gcs-assets';
export const ASSETS_STORAGE_VERSION = 1;
// Which assets are ticked for the next generation, and which one is open in Preview/Inspector.
export const SELECTION_STORAGE_KEY = 'gcs-selection';

// Folder (relative to the project root) where uploaded files are written in development.
// Listed in .gitignore. Used by src/lib/server/storage/index.ts.
export const FILE_STORAGE_DIR = '.local-storage/uploads';

// ─── Routes ────────────────────────────────────────────────────────────────────
export const UPLOAD_ROUTE = '/api/uploads'; // POST { projectId, mimeType, size } → signed upload link
export const FILES_ROUTE = '/api/files'; // GET (R2: redirect to a signed link) / DELETE /api/files/<key>
// Files are never rewritten under the same key, so browsers may cache them for good.
export const FILE_CACHE_CONTROL = 'private, max-age=31536000, immutable';
export const FILE_RESPONSE_HEADERS = { 'X-Content-Type-Options': 'nosniff' };
// Images drawn onto canvases are loaded with CORS, so the canvas can still be exported when the
// file comes from Cloudflare R2 through a redirect (Phase 9).
export const IMAGE_CROSS_ORIGIN = 'anonymous';

// ─── Kinds, purposes, sources ──────────────────────────────────────────────────
export const ASSET_KINDS = ['text', 'image', 'video', 'animation'] as const;
export type AssetKind = (typeof ASSET_KINDS)[number];
export const ASSET_KIND_LABELS: Record<AssetKind, { one: string; many: string }> = {
  text: { one: 'note', many: 'notes' },
  image: { one: 'image', many: 'images' },
  video: { one: 'video', many: 'videos' },
  animation: { one: 'animation', many: 'animations' },
};
export const ASSET_KIND_FILTER_LABELS: Record<AssetKind, string> = {
  text: 'Notes',
  image: 'Images',
  video: 'Videos',
  animation: 'Animations',
};

export const ASSET_PURPOSES = ['game', 'promo'] as const;
export type AssetPurpose = (typeof ASSET_PURPOSES)[number];
export const ASSET_PURPOSE_LABELS: Record<AssetPurpose, string> = {
  game: 'Game asset',
  promo: 'Promotional',
};

export const ASSET_SOURCES = ['uploaded', 'generated'] as const;
export type AssetSource = (typeof ASSET_SOURCES)[number];
export const ASSET_SOURCE_LABELS: Record<AssetSource, string> = {
  uploaded: 'Uploaded',
  generated: 'Generated',
};

// ─── Limits and upload rules ───────────────────────────────────────────────────
export const ASSET_LIMITS = {
  nameMax: 80,
  descriptionMax: 1000,
  textMax: 8000, // Characters in a note
  noteNameWords: 6, // A note without a title is named after its first words
  createManyMax: 5000, // Assets created or deleted in one request (duplicating a project)
};

const MB = 1024 * 1024;

// Files sent to storage at the same time when several are uploaded together.
export const UPLOAD_CONCURRENCY = 4;

// What can be uploaded. SVG is left out on purpose: it can carry scripts.
export const UPLOAD_RULES: Record<
  'image' | 'video',
  { maxBytes: number; types: Record<string, string> } // MIME type → file extension
> = {
  image: {
    maxBytes: 20 * MB,
    types: {
      'image/png': 'png',
      'image/jpeg': 'jpg',
      'image/webp': 'webp',
      'image/gif': 'gif',
    },
  },
  video: {
    maxBytes: 200 * MB,
    types: {
      'video/mp4': 'mp4',
      'video/webm': 'webm',
    },
  },
};

// Reading an upload's size or duration in the browser gives up after this long.
export const MEDIA_PROBE_TIMEOUT_MS = 4000;

// How the Inspector shows when an asset was added (locale: DATE_LOCALE in projects_config.ts).
export const ASSET_DATE_FORMAT: Intl.DateTimeFormatOptions = {
  dateStyle: 'medium',
  timeStyle: 'short',
};

// ─── Text ──────────────────────────────────────────────────────────────────────
export const UNCATEGORIZED_LABEL = 'No category';

/** "3 notes, 2 images selected". Kinds with no items are left out. */
export function selectionSummary(counts: Partial<Record<AssetKind, number>>): string {
  const parts = ASSET_KINDS.filter((k) => (counts[k] ?? 0) > 0).map((k) => {
    const n = counts[k]!;
    return `${n} ${n === 1 ? ASSET_KIND_LABELS[k].one : ASSET_KIND_LABELS[k].many}`;
  });
  return parts.length ? `${parts.join(', ')} selected` : 'Nothing selected';
}

export const REFERENCE_BOARD_TEXT = {
  addNote: 'Add note',
  upload: 'Upload',
  uploading: 'Uploading…',
  uploadLabel: 'Upload images or videos',
  filterLabel: 'Show',
  filterAll: 'All',
  selectAll: 'Select all',
  clear: 'Clear',
  itemsLabel: 'References',
  select: (name: string) => `Use ${name} in the next generation`,
  open: (name: string) => `Open ${name} in Preview and Inspector`,
  actions: (name: string) => `Actions for ${name}`,
  edit: 'Edit details',
  removeFromBoard: 'Remove from board',
  delete: 'Delete…',
  emptyTitle: 'Nothing on the board yet',
  emptyBody:
    'Add notes, images, and videos that describe what you want. Tick the ones to use when you generate.',
  noMatch: 'Nothing of this type on the board.',
  dropHint: 'Drop images or videos to upload them',
  noteTitle: 'Add a note',
  noteNameLabel: 'Title',
  noteNameHelp: 'Optional. Without one, the first few words are used.',
  noteTextLabel: 'Note',
  noteTextPlaceholder: 'A courier who rides a hover-bike through flooded streets at night…',
  noteTextRequired: 'Write the note first.',
  categoryLabel: 'Category',
  tagsLabel: 'Tags',
  tagsPlaceholder: 'Add a tag and press Enter',
  saveNote: 'Add note',
  cancel: 'Cancel',
};

export const ASSET_LIBRARY_TEXT = {
  searchLabel: 'Search assets',
  searchPlaceholder: 'Search names, notes, and tags',
  purposeLabel: 'Purpose',
  categoryLabel: 'Category',
  kindLabel: 'Type',
  sourceLabel: 'Source',
  tagLabel: 'Tag',
  any: 'Any',
  anyCategory: 'Any category',
  count: (n: number) => (n === 1 ? '1 asset' : `${n} assets`),
  itemsLabel: 'Assets',
  onBoard: 'On the Reference Board',
  emptyTitle: 'No assets yet',
  emptyBody:
    'Upload files or add notes on the Reference Board. Generated assets will appear here too.',
  noMatchTitle: 'No matching assets',
  noMatchBody: 'Try other filters.',
  clearFilters: 'Clear filters',
};

export const PREVIEW_TEXT = {
  emptyTitle: 'Nothing selected',
  emptyBody: 'Pick an asset in the Asset Library or on the Reference Board to see it here.',
  missingFile: 'This file couldn’t be loaded.',
};

export const INSPECTOR_TEXT = {
  emptyBody: 'Select an asset to see and edit its details.',
  nameLabel: 'Name',
  descriptionLabel: 'Description',
  descriptionHelp: 'Added to prompts whenever this asset is used or regenerated.',
  noteLabel: 'Note',
  purposeLabel: 'Purpose',
  categoryLabel: 'Category',
  promoTypeLabel: 'Promo type',
  noPromoType: 'None',
  tagsLabel: 'Tags',
  tagsPlaceholder: 'Add a tag and press Enter',
  selected: 'Use in the next generation',
  onBoard: 'Show on the Reference Board',
  cover: 'Use as project cover',
  removeCover: 'Remove as cover',
  delete: 'Delete asset…',
  detailsHeading: 'Details',
  kind: 'Type',
  source: 'Source',
  size: 'File size',
  dimensions: 'Dimensions',
  duration: 'Length',
  created: 'Added',
  lineageHeading: 'Made from',
  lineageMissing: 'Deleted asset',
  lineageModel: 'Model',
  showPrompt: 'Show prompt',
  hidePrompt: 'Hide prompt',
  consistencyHeading: 'Consistency',
  pinnedHelp:
    'Pinned references are ticked automatically whenever you regenerate this asset, so it stays consistent.',
  pinnedNone: 'Nothing pinned.',
  pinTicked: (n: number) => (n === 1 ? 'Pin the ticked item' : `Pin the ${n} ticked items`),
  unpin: (name: string) => `Unpin ${name}`,
  regenerate: 'Regenerate',
  regenerateHelp: 'Ticks its inputs and pinned references, and sets up the Generation panel.',
  seconds: (s: number) => `${s.toFixed(1)} s`,
  pixels: (w: number, h: number) => `${w} × ${h}`,
};

export const DELETE_ASSET_TEXT = {
  title: (name: string) => `Delete “${name}”?`,
  body: 'The asset and its file are removed from this project. You can undo this for a few seconds.',
  confirm: 'Delete asset',
  cancel: 'Cancel',
};

export const CATEGORY_GUIDE_TEXT = {
  intro: 'What the AI is told about each category when it generates for this project.',
  builtIn: 'Built-in',
  custom: 'Custom',
  edited: 'Edited',
  assetCount: (n: number) => (n === 1 ? '1 asset' : `${n} assets`),
  showMore: 'Show full description',
  showLess: 'Show less',
  edit: 'Edit categories',
};

export const ASSET_TOAST_TEXT = {
  noteAdded: 'Note added',
  uploaded: (n: number) => (n === 1 ? 'File uploaded' : `${n} files uploaded`),
  uploadFailed: 'Upload failed',
  deleted: 'Asset deleted',
  coverSet: 'Project cover set',
  loadFailed: 'Some assets couldn’t be read',
  loadFailedBody: 'They were skipped but kept in storage.',
};

// Server-side upload errors, returned as `{ error }` and shown in the failure toast.
export const UPLOAD_ERRORS = {
  noFile: 'No file was sent.',
  badProject: 'Unknown project.',
  badType: (type: string) =>
    `${type || 'This file type'} isn’t supported. Use PNG, JPEG, WebP, GIF, MP4, or WebM.`,
  tooLarge: (maxMb: number) => `The file is larger than ${maxMb} MB.`,
  writeFailed: 'The file couldn’t be saved.',
  network: 'The server couldn’t be reached.',
};

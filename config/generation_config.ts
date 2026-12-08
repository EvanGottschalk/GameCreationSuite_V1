// Asset generation: output types, aspect ratios, limits, polling, prompt templates, and all text
// for the Generation panel. Used by src/features/generation/*, src/lib/generation/*,
// src/lib/server/generation/*, src/app/api/generate/*, and Settings → AI providers.

// ─── Output types ──────────────────────────────────────────────────────────────
// What a generation produces. Unavailable types show in pickers, disabled and marked
// COMING_SOON_LABEL (config/game_platform_config.ts).
export const OUTPUT_TYPE_IDS = [
  'image',
  'video_loop',
  'sprite_sheet',
  'rig_animation',
  'video',
  'text',
] as const;
export type OutputTypeId = (typeof OUTPUT_TYPE_IDS)[number];

export const GENERATION_PURPOSES = ['game', 'promo'] as const;
export type GenerationPurpose = (typeof GENERATION_PURPOSES)[number];

export interface OutputType {
  id: OutputTypeId;
  label: string;
  available: boolean;
  /** Where it's offered: game assets, promotional materials, or both. */
  purposes: GenerationPurpose[];
}

export const OUTPUT_TYPES: OutputType[] = [
  { id: 'image', label: 'Image', available: true, purposes: ['game', 'promo'] },
  { id: 'video_loop', label: 'Video loop', available: true, purposes: ['game'] },
  { id: 'sprite_sheet', label: 'Sprite sheet', available: false, purposes: ['game'] },
  { id: 'rig_animation', label: 'Skeletal animation', available: false, purposes: ['game'] },
  // Promotional: single-shot video ads (commercials) and ad copy written by Claude.
  { id: 'video', label: 'Video clip', available: true, purposes: ['promo'] },
  { id: 'text', label: 'Text', available: true, purposes: ['promo'] },
];

// The kind of asset (and file) each output type that makes a file produces. Text (ad copy) is
// saved as a note instead.
export const OUTPUT_ASSET_KIND: Partial<Record<OutputTypeId, 'image' | 'video'>> = {
  image: 'image',
  video_loop: 'video',
  video: 'video',
};

// ─── Shape and length ──────────────────────────────────────────────────────────
export const ASPECT_RATIO_IDS = ['auto', '1:1', '4:3', '3:4', '4:5', '16:9', '9:16'] as const;
export type AspectRatioId = (typeof ASPECT_RATIO_IDS)[number];
export const ASPECT_RATIOS: { id: AspectRatioId; label: string }[] = [
  { id: 'auto', label: 'Model default' },
  { id: '1:1', label: 'Square (1:1)' },
  { id: '4:3', label: 'Landscape (4:3)' },
  { id: '3:4', label: 'Portrait (3:4)' },
  { id: '4:5', label: 'Portrait (4:5)' },
  { id: '16:9', label: 'Wide (16:9)' },
  { id: '9:16', label: 'Tall (9:16)' },
];

export const DEFAULT_ASPECT_RATIO: AspectRatioId = 'auto';
export const DEFAULT_VIDEO_SECONDS = 5;
// Video loops end on their first frame unless the user turns it off.
export const DEFAULT_SEAMLESS_LOOP = true;

// ─── Routes and storage ────────────────────────────────────────────────────────
// POST starts a job; GET /api/generate/<jobId>?model=…&endpoint=…&project=…&type=… checks it.
export const GENERATE_ROUTE = '/api/generate';
export const JOB_QUERY = {
  model: 'model',
  endpoint: 'endpoint',
  project: 'project',
  type: 'type',
} as const;
export const JOB_RESPONSE_HEADERS = { 'Cache-Control': 'no-store' };

// The Generation panel's thread and form, per project (saved in the database since Phase 9).
export const GENERATION_STORAGE_KEY = 'gcs-generations';
export const GENERATION_STORAGE_VERSION = 1;

// Mode a Generation panel opens in when a layout preset asks for one (config/panel_config.ts).
export const DEFAULT_GENERATION_PURPOSE: GenerationPurpose = 'game';

// ─── Limits and polling ────────────────────────────────────────────────────────
export const GENERATION_LIMITS = {
  messageMax: 2000,
  /** References one request may carry. */
  notesMax: 40,
  imagesMax: 20,
  videosMax: 20,
  /** When a prompt is too long, notes are cut to these lengths in turn (0 = titles only). */
  noteCharSteps: [1200, 400, 120, 0],
  /** Running generations per project; more wait until one finishes. */
  activeJobsMax: 3,
  /** Entries kept in a project's thread; the oldest are dropped (and unsaved files deleted). */
  threadMax: 40,
  /** How long to wait before giving up on a job. */
  jobTimeoutMs: 20 * 60 * 1000,
  /** Consecutive failed status checks before a job is marked failed. */
  pollFailuresMax: 6,
};

// How often a running job is checked, by output type.
export const POLL_INTERVAL_MS: Partial<Record<OutputTypeId, number>> = {
  image: 2500,
  video_loop: 5000,
  video: 5000,
};
// The poller wakes this often and checks the jobs that are due.
export const POLL_TICK_MS = 1000;

// ─── Prompt templates ──────────────────────────────────────────────────────────
// Used by the Prompt Builder (src/lib/generation/promptBuilder.ts). Sections are joined with a
// blank line; empty sections are left out.
export const PROMPT_TEMPLATE = {
  task: {
    image: (category: string | null) =>
      category
        ? `Create one ${category} asset for a video game.`
        : 'Create one asset for a video game.',
    video_loop: (category: string | null) =>
      `Animate the first reference image into a short clip of ${
        category ? `a ${category}` : 'a game asset'
      } for a video game. Keep the subject, art style, colors, and framing the same; add only motion.`,
  } as Partial<Record<OutputTypeId, (category: string | null) => string>>,
  loop: 'The clip must loop seamlessly: its last frame matches its first.',
  request: (message: string) => `Request: ${message}`,
  category: (label: string, description: string) => `What “${label}” means: ${description}`,
  game: (name: string, gameType: string, platform: string, description: string) =>
    `The game is “${name}”, a ${gameType} game, ${platform.toLowerCase()}.${
      description ? ` ${description}` : ''
    }`,
  basedOn: (name: string, description: string) =>
    `This is a new version of the existing asset “${name}”.${
      description ? ` ${description}` : ''
    } Keep its identity and design.`,
  notesHeading: 'Notes from the game designer:',
  note: (n: number, title: string | null, text: string) =>
    `${n}. ${title ? `${title}: ` : ''}${text}`,
  imagesHeading: 'Reference images, in the order attached:',
  image: (n: number, name: string, description: string) =>
    `${n}. “${name}”${description ? `: ${description}` : ''}`,
  consistency:
    'Match the reference images closely: keep characters, proportions, outfits, colors, and art style consistent with them.',
  videosHeading: 'Related videos (described here, not attached):',
  video: (name: string, description: string) =>
    `- “${name}”${description ? `: ${description}` : ''}`,
  ellipsis: '…',
};

// ─── Text ──────────────────────────────────────────────────────────────────────
// Saved results are named after their instructions, cut at a word to at most this many characters.
export const GENERATED_NAME_MAX = 60;

/** Name for a saved result: its instructions (capitalized, cut at a word), else "New <category>". */
export function generatedAssetName(message: string, categoryLabel: string | null): string {
  const clean = message.trim().replace(/\s+/g, ' ');
  if (!clean) return `New ${categoryLabel ?? 'asset'}`;
  const cut =
    clean.length <= GENERATED_NAME_MAX
      ? clean
      : clean.slice(0, clean.lastIndexOf(' ', GENERATED_NAME_MAX) + 1 || GENERATED_NAME_MAX).trim();
  return cut.charAt(0).toUpperCase() + cut.slice(1);
}

export const GENERATION_PANEL_TEXT = {
  formLabel: 'New generation',
  referencesHeading: 'References',
  referencesHelp: 'Tick items on the Reference Board or in the Inspector to add them.',
  nothingSelected: 'Nothing is ticked.',
  clear: 'Clear',
  categoryLabel: 'Category',
  outputLabel: 'Output',
  modelLabel: 'Model',
  aspectLabel: 'Shape',
  durationLabel: 'Length',
  seconds: (n: number) => `${n} seconds`,
  loopLabel: 'Seamless loop',
  messageLabel: 'Instructions',
  messagePlaceholder: 'What should it be? e.g. a brass key card that opens the bike garage',
  generate: 'Generate',
  sending: 'Sending…',
  showPrompt: 'Show prompt',
  hidePrompt: 'Hide prompt',
  promptShortened: 'Shortened to fit this model.',
  basedOn: (name: string) => `New version of “${name}”`,
  clearBasedOn: 'Stop making a new version',
  // Why Generate is unavailable, or what will happen.
  needsImage: 'Tick an image to animate. Video loops start from the first ticked image.',
  needsInput: 'Write instructions or tick at least one reference.',
  tooManyActive: (n: number) => `Up to ${n} generations run at once. Wait for one to finish.`,
  noKey: (provider: string, envKeys: string[]) =>
    `${provider} isn’t connected. Add ${envKeys.join(' and ')} to .env and restart the server, or pick a model from another provider.`,
  openProviders: 'AI provider settings',
  imagesCapped: (model: string, max: number, ticked: number) =>
    max === 1
      ? `${model} takes one image, so only the first ticked image is sent.`
      : `${model} takes up to ${max} images, so the first ${max} of the ${ticked} ticked are sent.`,
  textOnly: 'No image is ticked, so the model works from text alone.',
  startFrame: (name: string, others: number) =>
    `Starts from “${name}”, the first ticked image.${
      others > 0
        ? ` The other ${others === 1 ? 'image isn’t' : `${others} images aren’t`} sent.`
        : ''
    }`,
  videosDescribed: 'Ticked videos are described in the prompt. Models can’t take video input yet.',
  // Thread
  threadLabel: 'Generations',
  emptyTitle: 'Nothing generated yet',
  emptyBody: 'Tick references, pick a category, and press Generate. Results appear here.',
  noMessage: 'No extra instructions',
  references: (n: number) => (n === 1 ? '1 reference' : `${n} references`),
  status: {
    submitting: 'Sending…',
    queued: 'Waiting in the queue…',
    queuedAt: (position: number) => `Waiting in the queue, position ${position + 1}…`,
    running: 'Generating…',
    failed: 'Didn’t work',
  },
  save: 'Save to library',
  saved: 'Saved to library',
  open: 'Open',
  useAsReference: 'Use as reference',
  regenerate: 'Regenerate',
  discard: 'Discard',
  retry: 'Try again',
  remove: 'Remove',
  resultLabel: (category: string) => `Generated ${category}`,
  resultActions: 'Result actions',
};

export const GENERATION_TOAST_TEXT = {
  saved: 'Saved to the Asset Library',
  addedToBoard: 'Added to the Reference Board and ticked',
  regenerateReady: 'Ready to regenerate',
  regenerateReadyBody: 'Its references are ticked. Press Generate in the Generation panel.',
  failed: 'Generation failed',
  discarded: 'Result discarded', // With an Undo button (Phase 10)
  removed: 'Removed from the thread', // A saved result: the asset stays in the library
};

// Errors the generate routes return as `{ error }`. Shown in the thread.
export const GENERATION_ERRORS = {
  badRequest: 'The generation request was incomplete.',
  unknownModel: 'That model isn’t available.',
  unavailableType: 'That output type isn’t available yet.',
  noKey: (provider: string, envKeys: string[]) =>
    `${provider} isn’t connected. Add ${envKeys.join(' and ')} to .env, then restart the server.`,
  needsImage: 'This model needs a reference image.',
  missingFile: (name: string) => `The file for “${name}” couldn’t be found.`,
  rejectedKey: (provider: string, envKeys: string[]) =>
    `${provider} rejected the key. Check ${envKeys.join(' and ')} in .env.`,
  providerSaid: (provider: string, message: string) => `${provider}: ${message}`,
  providerFailed: (provider: string, status: number) =>
    `${provider} couldn’t run this request (error ${status}).`,
  unreachable: (provider: string) =>
    `${provider} couldn’t be reached. Check your connection and try again.`,
  noAnswer: 'The generation server didn’t answer. Try again.',
  downloadFailed: 'The finished file couldn’t be downloaded. Try again.',
  lostResult: 'This result is no longer stored. Generate it again.',
  noOutput: 'The model finished without returning a file.',
  blocked: 'The model’s safety filter blocked this result. Try different instructions.',
  badOutput: 'The model returned a file that couldn’t be saved.',
  timedOut: 'This generation took too long and was stopped.',
  interrupted: 'The page was closed before this generation was sent.',
  network: 'The server couldn’t be reached.',
  // Ad copy (Claude)
  copyRefused: 'Claude declined to write this. Try different instructions.',
  copyEmpty: 'Claude returned no text. Try again.',
  copyCutOff: 'The copy was cut off because it ran too long. Try asking for less.',
};

// Promotional materials: promo types (with their AI descriptions), formats, platforms, ad copy
// kinds, the Ad Composer's layouts, and all promo text. Same pattern as asset categories
// (config/asset_categories_config.ts). Used by the Generation panel (Promotional mode), the Prompt
// Builder, the ad copy route (src/app/api/copy), and the Ad Composer (Preview panel).

import type { PlatformFocusId } from './game_platform_config';
import type { AspectRatioId, OutputTypeId } from './generation_config';

// ─── Promo types ───────────────────────────────────────────────────────────────
export const PROMO_TYPE_IDS = [
  'image_ad',
  'commercial',
  'social_post',
  'store_art',
  'key_art',
  'app_icon',
  'splash_screen',
  'ad_copy',
] as const;
export type PromoTypeId = (typeof PROMO_TYPE_IDS)[number];

export interface PromoType {
  id: PromoTypeId;
  label: string;
  /** One line shown in pickers. */
  summary: string;
  /** What the AI is told this promo type is. */
  aiDescription: string;
  /** Output types it can produce; the first is the default. */
  outputs: OutputTypeId[];
  /** Formats offered; the first that suits the project's Platform Focus is the default. */
  formats: PromoFormatId[];
}

export const PROMO_TYPES: PromoType[] = [
  {
    id: 'image_ad',
    label: 'Image ad',
    summary: 'A static ad for social feeds, banners, and display networks.',
    aiDescription:
      'An Image Ad is a single eye-catching image that sells the game in under two seconds. Show the game’s hero or most striking moment, with a clear focal point, strong contrast, and bold color. Leave calm space for a headline and a call-to-action button.',
    outputs: ['image'],
    formats: ['vertical', 'portrait', 'square', 'wide'],
  },
  {
    id: 'commercial',
    label: 'Commercial',
    summary: 'A short single-shot video ad.',
    aiDescription:
      'A Commercial is a short single-shot video ad. Open on motion within the first second, keep the camera dynamic but readable, and end on a strong, clean frame of the game’s hero or world.',
    outputs: ['video'],
    formats: ['vertical', 'wide', 'square'],
  },
  {
    id: 'social_post',
    label: 'Social post',
    summary: 'An image or short video for social channels.',
    aiDescription:
      'A Social Post is native-feeling content for a social feed: playful and shareable rather than salesy. It can show a character moment, a behind-the-scenes look, or a striking scene from the game.',
    outputs: ['image', 'video'],
    formats: ['portrait', 'square', 'vertical', 'wide'],
  },
  {
    id: 'store_art',
    label: 'Store listing art',
    summary: 'App Store and Google Play screenshots and feature graphics.',
    aiDescription:
      'Store Listing Art is shown on an app store page. It must look like the real game: show the game’s actual characters, world, and art style, clean and well lit, with room at the top for a short caption.',
    outputs: ['image'],
    formats: ['app_store_phone', 'play_phone', 'play_feature'],
  },
  {
    id: 'key_art',
    label: 'Key art / poster',
    summary: 'The game’s hero image, used everywhere.',
    aiDescription:
      'Key Art is the game’s signature poster image. Make it iconic and cinematic: the main character in a heroic pose against the game’s world, with depth, dramatic lighting, and a clear silhouette. Leave space for the game’s title.',
    outputs: ['image'],
    formats: ['portrait', 'wide', 'vertical', 'square'],
  },
  {
    id: 'app_icon',
    label: 'App icon',
    summary: 'The icon on the home screen and in the stores (Project Settings → Export).',
    aiDescription:
      'An App Icon is a square image read at thumbnail size. Use one bold, centered subject from the game (usually the hero or a signature item) with a simple silhouette, strong contrast, and a plain or softly lit background that fills the whole square edge to edge. No borders, rounded corners, shadows outside the square, or text.',
    outputs: ['image'],
    formats: ['square'],
  },
  {
    id: 'splash_screen',
    label: 'Splash screen',
    summary: 'Shown while the app opens (Project Settings → Export).',
    aiDescription:
      'A Splash Screen is shown for a moment while the game loads. Keep the important art in the center third (the edges are cropped on different screens), on a calm, even background that extends to every edge. No text.',
    outputs: ['image'],
    formats: ['square'],
  },
  {
    id: 'ad_copy',
    label: 'Ad copy',
    summary: 'Headlines, taglines, captions, store text, and scripts, written by Claude.',
    aiDescription:
      'Ad Copy is the text of the game’s marketing: short, concrete, and in the game’s own tone. Sell what makes the game fun, not generic praise.',
    outputs: ['text'],
    formats: [],
  },
];

export const DEFAULT_PROMO_TYPE_ID: PromoTypeId = 'image_ad';

// Longest promo labels and descriptions a request may carry.
export const PROMO_LIMITS = { labelMax: 80, descriptionMax: 1000 };

export const promoTypeById = (id: string | null | undefined) =>
  PROMO_TYPES.find((p) => p.id === id);

// ─── Formats ───────────────────────────────────────────────────────────────────
// Each format sets the generation shape and the size the Ad Composer exports. Store sizes are
// generated at the nearest shape and cropped to size on export.
export const PROMO_FORMAT_IDS = [
  'square',
  'portrait',
  'vertical',
  'wide',
  'app_store_phone',
  'play_phone',
  'play_feature',
] as const;
export type PromoFormatId = (typeof PROMO_FORMAT_IDS)[number];

export interface PromoFormat {
  id: PromoFormatId;
  label: string;
  /** Where it's used, shown in pickers and told to the AI. */
  usedFor: string;
  aspectRatio: AspectRatioId;
  /** Export size in pixels. */
  width: number;
  height: number;
}

export const PROMO_FORMATS: PromoFormat[] = [
  {
    id: 'square',
    label: 'Square (1:1)',
    usedFor: 'social feeds',
    aspectRatio: '1:1',
    width: 1080,
    height: 1080,
  },
  {
    id: 'portrait',
    label: 'Portrait (4:5)',
    usedFor: 'Instagram and Facebook feeds',
    aspectRatio: '4:5',
    width: 1080,
    height: 1350,
  },
  {
    id: 'vertical',
    label: 'Vertical (9:16)',
    usedFor: 'stories, reels, TikTok, and Shorts',
    aspectRatio: '9:16',
    width: 1080,
    height: 1920,
  },
  {
    id: 'wide',
    label: 'Wide (16:9)',
    usedFor: 'YouTube and the web',
    aspectRatio: '16:9',
    width: 1920,
    height: 1080,
  },
  {
    // Apple's required 6.9-inch iPhone screenshot size.
    id: 'app_store_phone',
    label: 'App Store iPhone screenshot',
    usedFor: 'the App Store (6.9-inch iPhone)',
    aspectRatio: '9:16',
    width: 1320,
    height: 2868,
  },
  {
    id: 'play_phone',
    label: 'Google Play phone screenshot',
    usedFor: 'Google Play phone screenshots',
    aspectRatio: '9:16',
    width: 1080,
    height: 1920,
  },
  {
    id: 'play_feature',
    label: 'Google Play feature graphic',
    usedFor: 'the Google Play feature graphic',
    aspectRatio: '16:9',
    width: 1024,
    height: 500,
  },
];

export const promoFormatById = (id: string | null | undefined) =>
  PROMO_FORMATS.find((f) => f.id === id);

// Default format by the project's Platform Focus: phones get vertical, the web gets wide.
export const PLATFORM_FOCUS_PROMO_FORMAT: Record<PlatformFocusId, PromoFormatId> = {
  mobile_first: 'vertical',
  web_first: 'wide',
};

/** The format a promo type starts with for a project. */
export function defaultPromoFormat(type: PromoType, focus: PlatformFocusId): PromoFormatId | null {
  const preferred = PLATFORM_FOCUS_PROMO_FORMAT[focus];
  return type.formats.includes(preferred) ? preferred : (type.formats[0] ?? null);
}

// ─── Platforms ─────────────────────────────────────────────────────────────────
// Where the promo will run. Told to the AI; picking one also picks its usual format.
export const PROMO_PLATFORM_IDS = [
  'any',
  'instagram',
  'tiktok',
  'youtube',
  'facebook',
  'x',
  'app_store',
  'google_play',
  'web',
] as const;
export type PromoPlatformId = (typeof PROMO_PLATFORM_IDS)[number];

export const PROMO_PLATFORMS: {
  id: PromoPlatformId;
  label: string;
  /** Its usual format; null keeps the current one. */
  format: PromoFormatId | null;
}[] = [
  { id: 'any', label: 'Any platform', format: null },
  { id: 'instagram', label: 'Instagram', format: 'portrait' },
  { id: 'tiktok', label: 'TikTok', format: 'vertical' },
  { id: 'youtube', label: 'YouTube', format: 'wide' },
  { id: 'facebook', label: 'Facebook', format: 'portrait' },
  { id: 'x', label: 'X', format: 'wide' },
  { id: 'app_store', label: 'App Store', format: 'app_store_phone' },
  { id: 'google_play', label: 'Google Play', format: 'play_phone' },
  { id: 'web', label: 'Website', format: 'wide' },
];

export const DEFAULT_PROMO_PLATFORM_ID: PromoPlatformId = 'any';

export const promoPlatformById = (id: string | null | undefined) =>
  PROMO_PLATFORMS.find((p) => p.id === id);

// The call to action promos suggest, by the project's Platform Focus.
export const PLATFORM_FOCUS_CTA: Record<PlatformFocusId, string> = {
  mobile_first: 'Download on iOS and Android',
  web_first: 'Play now in your browser',
};

// ─── Ad copy ───────────────────────────────────────────────────────────────────
// What Ad Copy can write. `overlay` is used by the Ad Composer's "Write with Claude" and isn't
// offered in the Generation panel.
export const COPY_KIND_IDS = [
  'headlines',
  'social_caption',
  'store_description',
  'commercial_script',
  'overlay',
] as const;
export type CopyKindId = (typeof COPY_KIND_IDS)[number];

export interface CopyKind {
  id: CopyKindId;
  label: string;
  /** What Claude is asked to write. */
  instructions: string;
  /** Shown in the Generation panel's picker. */
  listed: boolean;
}

export const COPY_KINDS: CopyKind[] = [
  {
    id: 'headlines',
    label: 'Headlines and taglines',
    instructions:
      'Write 5 ad headlines (at most 6 words each) and 5 taglines (at most 12 words each). Put each on its own line under a “Headlines” and a “Taglines” heading.',
    listed: true,
  },
  {
    id: 'social_caption',
    label: 'Social caption',
    instructions:
      'Write 3 alternative social media captions (at most 40 words each), each ending with the call to action and 3–5 relevant hashtags. Separate them with a blank line.',
    listed: true,
  },
  {
    id: 'store_description',
    label: 'Store description',
    instructions:
      'Write an app store listing: a short description (at most 80 characters), then a full description of 3 short paragraphs and a bulleted list of 4–6 features. Label each part.',
    listed: true,
  },
  {
    id: 'commercial_script',
    label: 'Commercial script',
    instructions:
      'Write a 15–30 second commercial script as numbered shots. For each shot give what is on screen and any voiceover or on-screen text. End on the game’s name and the call to action.',
    listed: true,
  },
  {
    id: 'overlay',
    label: 'Ad text',
    instructions:
      'Write the text for this image ad: a headline (at most 6 words), a subline (at most 12 words), and a call-to-action button label (at most 4 words). Base it on the image and the game.',
    listed: false,
  },
];

export const DEFAULT_COPY_KIND_ID: CopyKindId = 'headlines';
export const copyKindById = (id: string | null | undefined) => COPY_KINDS.find((k) => k.id === id);

// Claude request settings. Reference images are shrunk to this many pixels per side and sent as
// JPEG, and at most COPY_IMAGES_MAX are sent.
export const COPY_ROUTE = '/api/copy';
// Room for Claude's thinking plus the copy.
export const COPY_MAX_TOKENS = 8000;
// If one of these models declines a request, Anthropic re-runs it on a suitable fallback model
// within the same call (server-side fallbacks, beta).
export const COPY_FALLBACK_MODELS = ['claude-opus-5-5', 'claude-sonnet-5-5'];
export const COPY_FALLBACK_BETA = 'server-side-fallback-2026-07-01';
export const COPY_EFFORT = 'low' as const;
export const COPY_IMAGES_MAX = 4;
export const COPY_IMAGE_MAX_SIDE = 1024;
export const COPY_IMAGE_JPEG_QUALITY = 85;
export const COPY_TIMEOUT_MS = 90_000;

// What Claude is told about its job (the system prompt). Kept stable so it can be cached.
export const COPY_SYSTEM_PROMPT = [
  'You write marketing copy for indie video games, for the game’s own creator.',
  'Write in plain, vivid language with concrete details from the game. Avoid clichés such as “epic adventure awaits” and empty superlatives.',
  'Use only facts given about the game; never invent features, prices, ratings, awards, or release dates.',
  'Reply with the copy only: no preamble, no notes about your choices.',
  'Write plain text without Markdown: no asterisks, pound signs, or other formatting marks. Headings are plain lines.',
].join('\n');

// Prompt sections for ad copy (joined with blank lines; empty ones left out).
export const COPY_PROMPT = {
  task: (kind: string, instructions: string) => `Write: ${kind}.\n${instructions}`,
  promoType: (label: string, description: string) => `What “${label}” means: ${description}`,
  platform: (label: string) => `It will be used on ${label}.`,
  cta: (cta: string) => `Call to action: ${cta}.`,
  request: (message: string) => `The game designer asks: ${message}`,
  imagesNote: (n: number) =>
    n === 1
      ? 'The attached image shows the game.'
      : `The ${n} attached images show the game, in this order:`,
};

// ─── Prompt text for promo images and videos ───────────────────────────────────
// Used by the Prompt Builder (src/lib/generation/promptBuilder.ts) in Promotional mode.
export const PROMO_PROMPT = {
  task: {
    image: (label: string, game: string) =>
      `Create one promotional image (${label}) for the video game “${game}”.`,
    video: (label: string, game: string) =>
      `Create one short promotional video clip (${label}) for the video game “${game}”.`,
  } as Partial<Record<OutputTypeId, (label: string, game: string) => string>>,
  type: (label: string, description: string) => `What “${label}” means: ${description}`,
  format: (label: string, usedFor: string) => `Format: ${label}, for ${usedFor}.`,
  platform: (label: string) => `It will run on ${label}.`,
  // Image models render words poorly, so text is added later in the Ad Composer.
  noText:
    'Do not render any words, letters, numbers, logos, or user interface. Text is added separately.',
  references:
    'The reference images are the game’s real characters, items, and settings: show them as they are, in the same art style.',
  startFrame: 'Start from the first reference image and bring it to life with camera and motion.',
};

// ─── Generation panel text (Promotional mode) ──────────────────────────────────
export const PROMO_PANEL_TEXT = {
  purposeLabel: 'Purpose',
  purposes: { game: 'Game asset', promo: 'Promotional' },
  promoTypeLabel: 'Promo type',
  formatLabel: 'Format',
  platformLabel: 'Platform',
  copyKindLabel: 'Write',
  messagePlaceholder: 'What should it show or say? e.g. the courier racing the storm, at night',
  copyPlaceholder: 'Anything to stress? e.g. the 90-second runs and the soundtrack',
  // Hints
  textModelOnly: 'Ad copy is written by Claude.',
  imagesForCopy: (n: number) =>
    n === 1
      ? 'The first ticked image is shown to Claude.'
      : `The first ${n} ticked images are shown to Claude.`,
  cropHint: (format: string) =>
    `Generated at the nearest shape. The Ad Composer crops it to the ${format} size when you export.`,
  commercialStart: (name: string) =>
    `Starts from “${name}”, the first ticked image, so the clip takes that image’s shape.`,
  commercialTextOnly: 'No image is ticked, so the clip is made from text in the chosen shape.',
  trailersSoon: 'Multi-scene trailers with text cards and music',
  // Thread
  copyResultLabel: 'Ad copy',
  copy: 'Copy text',
  copied: 'Copied',
};

// ─── Ad Composer (Preview panel) ───────────────────────────────────────────────
export const AD_LAYOUT_IDS = ['top', 'bottom', 'center', 'split'] as const;
export type AdLayoutId = (typeof AD_LAYOUT_IDS)[number];

export const AD_LAYOUTS: { id: AdLayoutId; label: string }[] = [
  { id: 'bottom', label: 'Text at the bottom' },
  { id: 'top', label: 'Text at the top' },
  { id: 'center', label: 'Title in the center' },
  { id: 'split', label: 'Headline top, button bottom' },
];

export const AD_THEME_IDS = ['light', 'dark'] as const;
export type AdThemeId = (typeof AD_THEME_IDS)[number];

// Colors are part of the exported image, not the app's theme, so they're fixed values here.
export const AD_THEMES: Record<
  AdThemeId,
  {
    label: string;
    text: string;
    shade: string; // Gradient behind the text, from this color to transparent
    button: string;
    buttonText: string;
  }
> = {
  light: {
    label: 'Light text',
    text: '#ffffff',
    shade: 'rgba(12, 6, 28, 0.78)',
    button: '#7c3aed',
    buttonText: '#ffffff',
  },
  dark: {
    label: 'Dark text',
    text: '#170b33',
    shade: 'rgba(255, 255, 255, 0.82)',
    button: '#170b33',
    buttonText: '#ffffff',
  },
};

// Sizes as shares of the export's shorter side, so every format scales alike.
export const AD_TYPE_SCALE = {
  headline: 0.085,
  subline: 0.042,
  button: 0.038,
  margin: 0.07,
  lineGap: 0.25, // Extra space between lines, as a share of the font size
  buttonPadX: 0.9, // Button padding, as a share of its font size
  buttonPadY: 0.55,
  buttonRadius: 0.5,
  shadeShare: 0.5, // How far the gradient reaches, as a share of the height
};
export const AD_FONT_WEIGHTS = { headline: 700, subline: 500, button: 600 };
// CSS variables holding the app's fonts (src/app/globals.css); used to draw the ad.
export const AD_FONT_VARS = { display: '--font-display', body: '--font-body' };

export const AD_TEXT_MAX = { headline: 60, subline: 120, cta: 30 };

// The composer's starting choices (the format and button text follow the Platform Focus).
export const AD_DEFAULTS = {
  layoutId: 'bottom' as AdLayoutId,
  themeId: 'light' as AdThemeId,
  exportType: 'png' as 'png' | 'jpg',
};

export const AD_EXPORT_TYPES = [
  { id: 'png', label: 'PNG', mimeType: 'image/png', quality: undefined },
  { id: 'jpg', label: 'JPG', mimeType: 'image/jpeg', quality: 0.92 },
] as const;
export type AdExportTypeId = (typeof AD_EXPORT_TYPES)[number]['id'];

// The composer's fields, per project (saved in the database since Phase 9).
export const AD_COMPOSER_STORAGE_KEY = 'gcs-ad-composer';

export const AD_COMPOSER_TEXT = {
  open: 'Compose ad',
  close: 'Back to preview',
  heading: 'Ad Composer',
  intro: 'Put sharp text over this image, then export it or save it to the library.',
  formatLabel: 'Format',
  layoutLabel: 'Layout',
  themeLabel: 'Text color',
  headlineLabel: 'Headline',
  sublineLabel: 'Subline',
  ctaLabel: 'Button',
  ctaPlaceholder: 'e.g. Download now',
  write: 'Write with Claude',
  writing: 'Writing…',
  exportLabel: 'File type',
  export: 'Export',
  save: 'Save to library',
  saving: 'Saving…',
  previewLabel: (format: string) => `Ad preview, ${format}`,
  // Download name: the image's name and the format id, e.g. "Beat the flood - vertical".
  fileName: (name: string, formatId: string) =>
    `${name} - ${formatId}`.replace(/[^\w\- ]+/g, '').trim() || 'ad',
  savedName: (name: string) => `${name} (ad)`,
  savedDescription: (headline: string, subline: string) =>
    [headline, subline].filter((s) => s.trim()).join('. '),
  noClaude: 'Add ANTHROPIC_API_KEY to .env to write with Claude.',
};

export const AD_COMPOSER_TOAST_TEXT = {
  exported: 'Ad exported',
  saved: 'Ad saved to the Asset Library',
  writeFailed: 'Couldn’t write the ad text',
  saveFailed: 'Couldn’t save the ad',
};

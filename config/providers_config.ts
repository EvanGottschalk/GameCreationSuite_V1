// AI providers and their model catalogs. Used by Settings → AI providers (src/features/settings/),
// the model pickers (Generation panel, Settings, Project Settings), the provider adapters
// (src/lib/server/generation/), and the provider status route (src/app/api/providers/status/).
//
// API keys are never stored here or sent to the browser. They live in `.env` (see .env.example);
// the status route only reports whether each key is set.

import type { AspectRatioId, OutputTypeId } from './generation_config';

export const PROVIDER_IDS = ['fal', 'cloudflare', 'anthropic'] as const;
export type ProviderId = (typeof PROVIDER_IDS)[number];

export interface Provider {
  id: ProviderId;
  label: string;
  /** What the app uses it for, shown under the name. */
  purpose: string;
  /** Server-side environment variables the provider needs. All must be set. */
  envKeys: string[];
  /** Where to get them, shown when one is missing. */
  keyHelp: string;
  /** False: listed, marked "Coming soon", and not checked. */
  available: boolean;
}

export const PROVIDERS: Provider[] = [
  {
    id: 'fal',
    label: 'fal.ai',
    purpose: 'Generates images and video loops with many models. Paid per generation.',
    envKeys: ['FAL_KEY'],
    keyHelp: 'Create a key at fal.ai → Dashboard → Keys, and add a balance under Billing.',
    available: true,
  },
  {
    id: 'cloudflare',
    label: 'Cloudflare Workers AI',
    purpose:
      'Generates images with FLUX models. A free daily allowance covers testing (no video loops).',
    envKeys: ['CLOUDFLARE_ACCOUNT_ID', 'CLOUDFLARE_API_TOKEN'],
    keyHelp:
      'The account ID is on the Cloudflare dashboard (the same one R2 uses). Create the token under My Profile → API Tokens with the "Workers AI" template.',
    available: true,
  },
  {
    id: 'anthropic',
    label: 'Anthropic (Claude)',
    purpose: 'Writes ad copy for promotional materials, and the text in the Ad Composer.',
    envKeys: ['ANTHROPIC_API_KEY'],
    keyHelp: 'Create a key at platform.claude.com → API Keys.',
    available: true,
  },
];

export const providerLabel = (id: ProviderId) => PROVIDERS.find((p) => p.id === id)?.label ?? id;
export const providerEnvKeys = (id: ProviderId) =>
  PROVIDERS.find((p) => p.id === id)?.envKeys ?? [];

/**
 * Where an endpoint takes its reference image(s): one URL, a list of URLs, or (Cloudflare
 * multipart) numbered fields `input_image_0`, `input_image_1`, ….
 */
export type ImageField = 'image_url' | 'image_urls' | 'start_image_url' | 'input_image_n';

/**
 * One endpoint of a model. A model can have several (text only, one image, several images); the
 * adapter picks the first whose range covers the number of ticked images.
 */
export interface ModelEndpoint {
  /** fal.ai endpoint id or Cloudflare model id (`@cf/…`). */
  id: string;
  minImages: number;
  maxImages: number;
  /** Where the images go. Endpoints with maxImages 0 have none. */
  imageField?: ImageField;
  /** Only used for these output types (e.g. text-to-video for commercials, never for loops). */
  for?: OutputTypeId[];
  /** Overrides the model's `aspect` for this endpoint (image-to-video takes the image's shape). */
  aspect?: AspectField | null;
}

/** fal: how an aspect ratio is passed. A value is a preset name or a custom size. */
export interface AspectField {
  field: string;
  values: Partial<Record<AspectRatioId, string | { width: number; height: number }>>;
}

export interface ModelInfo {
  /** The model's id in this app (stored in settings). Usually its main endpoint id. */
  id: string;
  provider: ProviderId;
  label: string;
  description: string;
  outputTypes: OutputTypeId[];
  endpoints: ModelEndpoint[];
  /** Longest prompt the model accepts. Longer prompts are shortened (notes first). */
  promptMaxChars: number;
  /** Sent with every request to this model. */
  input?: Record<string, unknown>;
  /** How an aspect ratio is passed (fal). "Model default" (`auto`) leaves the field out. */
  aspect?: AspectField;
  /** Cloudflare: output `width` and `height` per aspect ratio. "Model default" sends neither. */
  sizes?: Partial<Record<AspectRatioId, { width: number; height: number }>>;
  /** Cloudflare: the request body is JSON or multipart form data. */
  requestFormat?: 'json' | 'multipart';
  /** Cloudflare: reference images are shrunk to fit this many pixels per side before sending. */
  referenceMaxSide?: number;
  /** Video models: clip lengths offered and how the loop's end frame is passed. */
  video?: { durationField: string; durations: number[]; endImageField: string };
}

// Cloudflare FLUX.2 output sizes (width and height 256–1920, multiples of 16).
const CLOUDFLARE_SIZES: Partial<Record<AspectRatioId, { width: number; height: number }>> = {
  '1:1': { width: 1024, height: 1024 },
  '4:3': { width: 1024, height: 768 },
  '3:4': { width: 768, height: 1024 },
  '4:5': { width: 1024, height: 1280 },
  '16:9': { width: 1344, height: 768 },
  '9:16': { width: 768, height: 1344 },
};

// fal's preset sizes for models that take `image_size` instead of `aspect_ratio`. 4:5 has no
// preset, so it's sent as a custom size.
const IMAGE_SIZE_PRESETS: AspectField['values'] = {
  '1:1': 'square_hd',
  '4:3': 'landscape_4_3',
  '3:4': 'portrait_4_3',
  '4:5': { width: 1024, height: 1280 },
  '16:9': 'landscape_16_9',
  '9:16': 'portrait_16_9',
};
const ASPECT_RATIO_VALUES: AspectField['values'] = {
  '1:1': '1:1',
  '4:3': '4:3',
  '3:4': '3:4',
  '4:5': '4:5',
  '16:9': '16:9',
  '9:16': '9:16',
};
// FLUX.1 Kontext has no 4:5; it makes 3:4 and the Ad Composer crops to the format.
const KONTEXT_ASPECT_VALUES: AspectField['values'] = { ...ASPECT_RATIO_VALUES, '4:5': '3:4' };
// Kling text-to-video makes 16:9, 9:16, or 1:1; other shapes use the nearest.
const KLING_ASPECT: AspectField = {
  field: 'aspect_ratio',
  values: {
    '1:1': '1:1',
    '4:3': '16:9',
    '3:4': '9:16',
    '4:5': '1:1',
    '16:9': '16:9',
    '9:16': '9:16',
  },
};

// Models offered in the pickers, grouped by provider. fal endpoint ids and input fields were
// checked against fal.ai's OpenAPI schemas
// (https://fal.ai/api/openapi/queue/openapi.json?endpoint_id=<id>) on 2026-11-30. Where a schema
// doesn't state an image limit, the limit is the model maker's guidance.
export const MODELS: ModelInfo[] = [
  {
    id: 'fal-ai/nano-banana-pro',
    provider: 'fal',
    label: 'Nano Banana Pro',
    description:
      'Google’s Gemini 3 Pro Image. Best at keeping a character the same across several references.',
    outputTypes: ['image'],
    endpoints: [
      { id: 'fal-ai/nano-banana-pro', minImages: 0, maxImages: 0 },
      { id: 'fal-ai/nano-banana-pro/edit', minImages: 1, maxImages: 8, imageField: 'image_urls' },
    ],
    promptMaxChars: 8000,
    input: { num_images: 1, output_format: 'png' },
    aspect: { field: 'aspect_ratio', values: ASPECT_RATIO_VALUES },
  },
  {
    id: 'fal-ai/nano-banana',
    provider: 'fal',
    label: 'Nano Banana',
    description:
      'Google’s Gemini 2.5 Flash Image. Fast and cheaper; works best with up to 3 references.',
    outputTypes: ['image'],
    endpoints: [
      { id: 'fal-ai/nano-banana', minImages: 0, maxImages: 0 },
      { id: 'fal-ai/nano-banana/edit', minImages: 1, maxImages: 3, imageField: 'image_urls' },
    ],
    promptMaxChars: 8000,
    input: { num_images: 1, output_format: 'png' },
    aspect: { field: 'aspect_ratio', values: ASPECT_RATIO_VALUES },
  },
  {
    id: 'fal-ai/flux-pro/kontext',
    provider: 'fal',
    label: 'FLUX.1 Kontext [pro]',
    description: 'Follows one reference image closely. Combining 2–4 references is experimental.',
    outputTypes: ['image'],
    endpoints: [
      { id: 'fal-ai/flux-pro/kontext/text-to-image', minImages: 0, maxImages: 0 },
      { id: 'fal-ai/flux-pro/kontext', minImages: 1, maxImages: 1, imageField: 'image_url' },
      { id: 'fal-ai/flux-pro/kontext/multi', minImages: 2, maxImages: 4, imageField: 'image_urls' },
    ],
    promptMaxChars: 4000,
    input: { num_images: 1, output_format: 'png' },
    aspect: { field: 'aspect_ratio', values: KONTEXT_ASPECT_VALUES },
  },
  {
    id: 'fal-ai/flux-2-pro',
    provider: 'fal',
    label: 'FLUX.2 [pro]',
    description: 'Sharp, detailed images. Combines up to 8 references.',
    outputTypes: ['image'],
    endpoints: [
      { id: 'fal-ai/flux-2-pro', minImages: 0, maxImages: 0 },
      { id: 'fal-ai/flux-2-pro/edit', minImages: 1, maxImages: 8, imageField: 'image_urls' },
    ],
    promptMaxChars: 4000,
    input: { output_format: 'png' },
    aspect: { field: 'image_size', values: IMAGE_SIZE_PRESETS },
  },
  {
    id: 'fal-ai/bytedance/seedream/v4/text-to-image',
    provider: 'fal',
    label: 'Seedream 4.0',
    description: 'ByteDance’s model. Combines up to 10 references.',
    outputTypes: ['image'],
    endpoints: [
      { id: 'fal-ai/bytedance/seedream/v4/text-to-image', minImages: 0, maxImages: 0 },
      {
        id: 'fal-ai/bytedance/seedream/v4/edit',
        minImages: 1,
        maxImages: 10,
        imageField: 'image_urls',
      },
    ],
    promptMaxChars: 4000,
    input: { num_images: 1 },
    aspect: { field: 'image_size', values: IMAGE_SIZE_PRESETS },
  },
  {
    id: 'fal-ai/kling-video/v2.5-turbo/pro/image-to-video',
    provider: 'fal',
    label: 'Kling 2.5 Turbo Pro',
    description:
      'Animates the first ticked image (or, for commercials, works from text alone). Fast, good motion.',
    outputTypes: ['video_loop', 'video'],
    endpoints: [
      {
        id: 'fal-ai/kling-video/v2.5-turbo/pro/text-to-video',
        minImages: 0,
        maxImages: 0,
        for: ['video'],
        aspect: KLING_ASPECT,
      },
      {
        id: 'fal-ai/kling-video/v2.5-turbo/pro/image-to-video',
        minImages: 1,
        maxImages: 1,
        imageField: 'image_url',
      },
    ],
    promptMaxChars: 2500,
    video: { durationField: 'duration', durations: [5, 10], endImageField: 'tail_image_url' },
  },
  {
    id: 'fal-ai/kling-video/v3/standard/image-to-video',
    provider: 'fal',
    label: 'Kling 3.0 Standard',
    description:
      'Animates the first ticked image (or, for commercials, works from text alone). Newer model, smoother motion.',
    outputTypes: ['video_loop', 'video'],
    endpoints: [
      {
        id: 'fal-ai/kling-video/v3/standard/text-to-video',
        minImages: 0,
        maxImages: 0,
        for: ['video'],
        aspect: KLING_ASPECT,
      },
      {
        id: 'fal-ai/kling-video/v3/standard/image-to-video',
        minImages: 1,
        maxImages: 1,
        imageField: 'start_image_url',
      },
    ],
    promptMaxChars: 2500,
    // Game loops are silent; sound effects are added in the game.
    input: { generate_audio: false },
    video: { durationField: 'duration', durations: [5, 10], endImageField: 'end_image_url' },
  },

  // Cloudflare Workers AI, checked against developers.cloudflare.com/workers-ai/models on
  // 2026-11-30. FLUX.2 models take multipart form data (even for text only) with up to 4
  // reference images in `input_image_0`…`input_image_3`, each at most 512×512 (documented for
  // FLUX.2 [dev]; confirmed live for [klein] 4B on 2026-11-30). Answers are base64 JPEG.
  // Free allowance: 10,000 neurons a day (CLOUDFLARE_FREE_NEURONS_PER_DAY).
  {
    id: '@cf/black-forest-labs/flux-2-klein-4b',
    provider: 'cloudflare',
    label: 'FLUX.2 [klein] 4B',
    description:
      'Fast and light. About 100 images a day fit in the free allowance. Takes up to 4 references.',
    outputTypes: ['image'],
    endpoints: [
      {
        id: '@cf/black-forest-labs/flux-2-klein-4b',
        minImages: 0,
        maxImages: 4,
        imageField: 'input_image_n',
      },
    ],
    promptMaxChars: 2048,
    requestFormat: 'multipart',
    sizes: CLOUDFLARE_SIZES,
    referenceMaxSide: 512,
  },
  {
    id: '@cf/black-forest-labs/flux-2-dev',
    provider: 'cloudflare',
    label: 'FLUX.2 [dev]',
    description:
      'Better quality, but a few images use up the free daily allowance. Takes up to 4 references.',
    outputTypes: ['image'],
    endpoints: [
      {
        id: '@cf/black-forest-labs/flux-2-dev',
        minImages: 0,
        maxImages: 4,
        imageField: 'input_image_n',
      },
    ],
    promptMaxChars: 2048,
    requestFormat: 'multipart',
    sizes: CLOUDFLARE_SIZES,
    referenceMaxSide: 512,
  },
  {
    id: '@cf/black-forest-labs/flux-1-schnell',
    provider: 'cloudflare',
    label: 'FLUX.1 [schnell]',
    description: 'Text only and very light. Good for quick drafts; ignores reference images.',
    outputTypes: ['image'],
    endpoints: [{ id: '@cf/black-forest-labs/flux-1-schnell', minImages: 0, maxImages: 0 }],
    promptMaxChars: 2048,
    requestFormat: 'json',
    input: { steps: 4 },
  },

  // Anthropic (Claude) writes ad copy. Ids from platform.claude.com's model list (2026-11-30).
  // Each takes up to COPY_IMAGES_MAX reference images (config/promo_config.ts).
  {
    id: 'claude-opus-5-5',
    provider: 'anthropic',
    label: 'Claude Opus 5.5',
    description: 'Anthropic’s most capable everyday model. The best writing.',
    outputTypes: ['text'],
    endpoints: [{ id: 'claude-opus-5-5', minImages: 0, maxImages: 4, imageField: 'image_urls' }],
    promptMaxChars: 20000,
  },
  {
    id: 'claude-sonnet-5-5',
    provider: 'anthropic',
    label: 'Claude Sonnet 5.5',
    description: 'Strong, natural copy for about half the price of Opus.',
    outputTypes: ['text'],
    endpoints: [{ id: 'claude-sonnet-5-5', minImages: 0, maxImages: 4, imageField: 'image_urls' }],
    promptMaxChars: 20000,
  },
  {
    id: 'claude-haiku-5-5',
    provider: 'anthropic',
    label: 'Claude Haiku 5.5',
    description: 'Fast and very cheap. Good for quick drafts of short copy.',
    outputTypes: ['text'],
    endpoints: [{ id: 'claude-haiku-5-5', minImages: 0, maxImages: 4, imageField: 'image_urls' }],
    promptMaxChars: 20000,
  },
];

// ─── Cloudflare Workers AI ─────────────────────────────────────────────────────
// POST <base>/accounts/<CLOUDFLARE_ACCOUNT_ID>/ai/run/<model id>, `Authorization: Bearer <token>`.
// Cloudflare answers synchronously, so the result is stored as soon as the request returns.
export const CLOUDFLARE_API_BASE = 'https://api.cloudflare.com/client/v4';
export const cloudflareRunUrl = (accountId: string, modelId: string) =>
  `${CLOUDFLARE_API_BASE}/accounts/${encodeURIComponent(accountId)}/ai/run/${modelId}`;
// A request that takes longer is abandoned.
export const CLOUDFLARE_TIMEOUT_MS = 120_000;
export const CLOUDFLARE_FREE_NEURONS_PER_DAY = 10_000;

// Used when neither the project nor Settings picks a model for an output type.
export const DEFAULT_MODELS: Partial<Record<OutputTypeId, string>> = {
  image: 'fal-ai/nano-banana-pro',
  video_loop: 'fal-ai/kling-video/v2.5-turbo/pro/image-to-video',
  video: 'fal-ai/kling-video/v2.5-turbo/pro/image-to-video',
  text: 'claude-opus-5-5',
};

// fal's generated files are downloaded into our own storage. Only these hosts (and their
// subdomains) are fetched, so a provider response can't make the server fetch anything else.
export const PROVIDER_OUTPUT_HOSTS = ['fal.media', 'fal.run', 'fal.ai'];

// Server route that reports which provider keys are set. Used by Settings → AI providers.
export const PROVIDER_STATUS_ROUTE = '/api/providers/status';
// The status must always be fresh (a key can be added between checks).
export const PROVIDER_STATUS_HEADERS = { 'Cache-Control': 'no-store' };

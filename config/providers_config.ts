// AI providers and their model catalogs. Used by Settings → AI providers (src/features/settings/),
// the Generation panel's model picker (src/features/generation/), the fal.ai adapter
// (src/lib/server/generation/), and the provider status route (src/app/api/providers/status/).
//
// API keys are never stored here or sent to the browser. They live in `.env` (see .env.example);
// the status route only reports whether each key is set.

import type { AspectRatioId, OutputTypeId } from './generation_config';

export const PROVIDER_IDS = ['fal', 'anthropic'] as const;
export type ProviderId = (typeof PROVIDER_IDS)[number];

export interface Provider {
  id: ProviderId;
  label: string;
  /** What the app uses it for, shown under the name. */
  purpose: string;
  /** Name of the server-side environment variable that holds the key. */
  envKey: string;
  /** Where to create a key, shown when it's missing. */
  keyHelp: string;
  /** False: listed, marked "Coming soon", and not checked. */
  available: boolean;
}

export const PROVIDERS: Provider[] = [
  {
    id: 'fal',
    label: 'fal.ai',
    purpose: 'Generates images and video loops.',
    envKey: 'FAL_KEY',
    keyHelp: 'Create a key at fal.ai → Dashboard → Keys.',
    available: true,
  },
  {
    id: 'anthropic',
    label: 'Anthropic (Claude)',
    purpose: 'Writes ad copy for promotional materials.',
    envKey: 'ANTHROPIC_API_KEY',
    keyHelp: 'Create a key at console.anthropic.com → API Keys.',
    available: false,
  },
];

/** The input field a fal.ai endpoint takes its reference image(s) in. */
export type ImageField = 'image_url' | 'image_urls' | 'start_image_url';

/**
 * One fal.ai endpoint of a model. A model can have several (text only, one image, several
 * images); the adapter picks the first whose range covers the number of ticked images.
 */
export interface ModelEndpoint {
  /** fal.ai endpoint id, checked against fal.ai's OpenAPI schema for the endpoint. */
  id: string;
  minImages: number;
  maxImages: number;
  /** Where the images go. Endpoints with maxImages 0 have none. */
  imageField?: ImageField;
}

export interface ModelInfo {
  /** The model's id in this app (stored in settings). Usually its main fal.ai endpoint id. */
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
  /** How an aspect ratio is passed. "Match references" (`auto`) leaves the field out. */
  aspect?: { field: string; values: Partial<Record<AspectRatioId, string>> };
  /** Video models: clip lengths offered and how the loop's end frame is passed. */
  video?: { durationField: string; durations: number[]; endImageField: string };
}

// fal's preset sizes for models that take `image_size` instead of `aspect_ratio`.
const IMAGE_SIZE_PRESETS: Partial<Record<AspectRatioId, string>> = {
  '1:1': 'square_hd',
  '4:3': 'landscape_4_3',
  '3:4': 'portrait_4_3',
  '16:9': 'landscape_16_9',
  '9:16': 'portrait_16_9',
};
const ASPECT_RATIO_VALUES: Partial<Record<AspectRatioId, string>> = {
  '1:1': '1:1',
  '4:3': '4:3',
  '3:4': '3:4',
  '16:9': '16:9',
  '9:16': '9:16',
};

// Models offered in the pickers. Endpoint ids and input fields were checked against fal.ai's
// OpenAPI schemas (https://fal.ai/api/openapi/queue/openapi.json?endpoint_id=<id>) on 2026-11-30.
// Where a schema doesn't state an image limit, the limit is the model maker's guidance.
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
    aspect: { field: 'aspect_ratio', values: ASPECT_RATIO_VALUES },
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
    description: 'Animates the first ticked image. Fast, good motion.',
    outputTypes: ['video_loop'],
    endpoints: [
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
    description: 'Animates the first ticked image. Newer model, smoother motion.',
    outputTypes: ['video_loop'],
    endpoints: [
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
];

// Used when neither the project nor Settings picks a model for an output type.
export const DEFAULT_MODELS: Partial<Record<OutputTypeId, string>> = {
  image: 'fal-ai/nano-banana-pro',
  video_loop: 'fal-ai/kling-video/v2.5-turbo/pro/image-to-video',
};

// Generated files are downloaded from the provider into our own storage. Only these hosts (and
// their subdomains) are fetched, so a provider response can't make the server fetch anything else.
export const PROVIDER_OUTPUT_HOSTS = ['fal.media', 'fal.run', 'fal.ai'];

// Server route that reports which provider keys are set. Used by Settings → AI providers.
export const PROVIDER_STATUS_ROUTE = '/api/providers/status';
// The status must always be fresh (a key can be added between checks).
export const PROVIDER_STATUS_HEADERS = { 'Cache-Control': 'no-store' };

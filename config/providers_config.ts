// AI providers and their model catalogs. Used by Settings → AI providers (src/features/settings/)
// and the provider status route (src/app/api/providers/status/route.ts). Phase 6 adds the
// adapter values (queue polling etc.) here.
//
// API keys are never stored here or sent to the browser. They live in `.env` (see .env.example);
// the status route only reports whether each key is set.

import type { OutputTypeId } from './generation_config';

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

export interface ModelInfo {
  /** fal.ai endpoint id. Verify against fal.ai's model pages before changing. */
  id: string;
  provider: ProviderId;
  label: string;
  description: string;
  outputTypes: OutputTypeId[];
  /** True if the model takes reference images (needed for consistent characters). */
  acceptsReferenceImages: boolean;
}

// fal.ai models offered in the model pickers. Endpoint ids taken from fal.ai's model docs
// (2026-11); Phase 6 confirms each one against the live API.
export const MODELS: ModelInfo[] = [
  {
    id: 'fal-ai/flux-pro/kontext',
    provider: 'fal',
    label: 'FLUX.1 Kontext [pro]',
    description: 'Follows a reference image closely. Best for consistent characters.',
    outputTypes: ['image'],
    acceptsReferenceImages: true,
  },
  {
    id: 'fal-ai/flux-pro/kontext/multi',
    provider: 'fal',
    label: 'FLUX.1 Kontext [pro], multi-image',
    description: 'Combines several reference images. Experimental.',
    outputTypes: ['image'],
    acceptsReferenceImages: true,
  },
  {
    id: 'fal-ai/flux-kontext/dev',
    provider: 'fal',
    label: 'FLUX.1 Kontext [dev]',
    description: 'Open-weight Kontext. Cheaper, less precise.',
    outputTypes: ['image'],
    acceptsReferenceImages: true,
  },
  {
    id: 'fal-ai/kling-video/v2.5-turbo/pro/image-to-video',
    provider: 'fal',
    label: 'Kling 2.5 Turbo Pro',
    description: 'Animates a still image. Fast, good motion.',
    outputTypes: ['video_loop'],
    acceptsReferenceImages: true,
  },
  {
    id: 'fal-ai/kling-video/v3/standard/image-to-video',
    provider: 'fal',
    label: 'Kling 3.0 Standard',
    description: 'Animates a still image, with optional generated audio.',
    outputTypes: ['video_loop'],
    acceptsReferenceImages: true,
  },
];

// Used when neither the project nor Settings picks a model for an output type.
export const DEFAULT_MODELS: Partial<Record<OutputTypeId, string>> = {
  image: 'fal-ai/flux-pro/kontext',
  video_loop: 'fal-ai/kling-video/v2.5-turbo/pro/image-to-video',
};

// Server route that reports which provider keys are set. Used by Settings → AI providers.
export const PROVIDER_STATUS_ROUTE = '/api/providers/status';
// The status must always be fresh (a key can be added between checks).
export const PROVIDER_STATUS_HEADERS = { 'Cache-Control': 'no-store' };

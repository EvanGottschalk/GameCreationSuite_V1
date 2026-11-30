import { z } from 'zod';
import { ASSET_LIMITS } from '@config/assets_config';
import { CATEGORY_LIMITS } from '@config/asset_categories_config';
import { GAME_TYPE_IDS, PLATFORM_FOCUS_IDS } from '@config/game_platform_config';
import {
  ASPECT_RATIO_IDS,
  DEFAULT_ASPECT_RATIO,
  DEFAULT_SEAMLESS_LOOP,
  GENERATION_LIMITS,
  OUTPUT_TYPE_IDS,
} from '@config/generation_config';
import { PROJECT_LIMITS } from '@config/projects_config';
import { fileRefSchema } from './asset';

const name = z.string().trim().min(1).max(ASSET_LIMITS.nameMax);
const description = z.string().max(ASSET_LIMITS.descriptionMax);

/**
 * What the browser sends to POST /api/generate. Asset records live in the browser until Phase 9,
 * so the request carries the ticked references' text and file keys; the server builds the prompt.
 */
export const generateRequestSchema = z.object({
  projectId: z.string().min(1),
  modelId: z.string().min(1),
  outputType: z.enum(OUTPUT_TYPE_IDS),
  aspectRatio: z.enum(ASPECT_RATIO_IDS).default(DEFAULT_ASPECT_RATIO),
  durationSeconds: z.number().int().positive().optional(),
  loop: z.boolean().default(DEFAULT_SEAMLESS_LOOP),
  message: z.string().max(GENERATION_LIMITS.messageMax),
  category: z
    .object({
      label: z.string().min(1).max(CATEGORY_LIMITS.labelMax),
      description: z.string().max(CATEGORY_LIMITS.aiDescriptionMax),
    })
    .nullable(),
  project: z.object({
    name: z.string().min(1).max(PROJECT_LIMITS.nameMax),
    description: z.string().max(PROJECT_LIMITS.descriptionMax),
    gameType: z.enum(GAME_TYPE_IDS),
    platformFocus: z.enum(PLATFORM_FOCUS_IDS),
  }),
  /** The asset being regenerated, when there is one. */
  basedOn: z.object({ name, description }).nullable(),
  notes: z
    .array(z.object({ name, text: z.string().min(1).max(ASSET_LIMITS.textMax) }))
    .max(GENERATION_LIMITS.notesMax),
  /** In the order they're attached. Each key must belong to `projectId`. */
  images: z
    .array(z.object({ name, description, fileKey: z.string().min(1) }))
    .max(GENERATION_LIMITS.imagesMax),
  videos: z.array(z.object({ name, description })).max(GENERATION_LIMITS.videosMax),
});
export type GenerateRequest = z.input<typeof generateRequestSchema>;
export type ParsedGenerateRequest = z.output<typeof generateRequestSchema>;

/** POST /api/generate's answer: a handle for polling, and what was sent. */
export interface GenerateResponse {
  jobId: string;
  endpointId: string;
  prompt: string;
  promptShortened: boolean;
  /** How many of the request's images were attached. */
  imagesSent: number;
}

/** GET /api/generate/<jobId>'s answer. */
export type JobStatusResponse =
  | { status: 'queued'; position?: number }
  | { status: 'running' }
  | { status: 'succeeded'; file: z.infer<typeof fileRefSchema> }
  | { status: 'failed'; error: string };

/** The Generation panel's form, per project (stored with the thread). */
export const generationDraftSchema = z.object({
  categoryId: z.string().nullable(),
  outputType: z.enum(OUTPUT_TYPE_IDS),
  /** Model picked in the panel, per output type. */
  models: z.record(z.string(), z.string()),
  aspectRatio: z.enum(ASPECT_RATIO_IDS),
  durationSeconds: z.number().int().positive(),
  loop: z.boolean(),
  message: z.string().max(GENERATION_LIMITS.messageMax),
  /** The asset being regenerated (a new version of it is made). */
  basedOnAssetId: z.string().nullable(),
});
export type GenerationDraft = z.infer<typeof generationDraftSchema>;

export const JOB_STATUSES = ['submitting', 'queued', 'running', 'succeeded', 'failed'] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

/** One entry of a project's Generation thread (stored in the browser). */
export const generationJobSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  createdAt: z.string(),
  // What was asked for. Inputs are asset ids, so Regenerate can rebuild the request.
  outputType: z.enum(OUTPUT_TYPE_IDS),
  modelId: z.string(),
  categoryId: z.string().nullable(),
  message: z.string(),
  aspectRatio: z.enum(ASPECT_RATIO_IDS),
  durationSeconds: z.number().optional(),
  loop: z.boolean(),
  inputAssetIds: z.array(z.string()),
  basedOnAssetId: z.string().nullable(),
  // What the provider did.
  status: z.enum(JOB_STATUSES),
  providerJobId: z.string().optional(),
  endpointId: z.string().optional(),
  prompt: z.string().optional(),
  promptShortened: z.boolean().optional(),
  queuePosition: z.number().optional(),
  error: z.string().optional(),
  output: fileRefSchema.optional(),
  /** Set once the result is saved as an asset. */
  savedAssetId: z.string().nullable(),
});
export type GenerationJob = z.infer<typeof generationJobSchema>;

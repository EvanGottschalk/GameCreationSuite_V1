import { GENERATION_ERRORS, OUTPUT_ASSET_KIND, OUTPUT_TYPES } from '@config/generation_config';
import { providerEnvKeys, providerLabel, type ProviderId } from '@config/providers_config';
import {
  isFileId,
  isSafeId,
  isValidFileKey,
  mimeTypeForKey,
  projectIdOfKey,
} from '@/lib/files/fileKeys';
import { buildPrompt, promptInputFromRequest } from '@/lib/generation/promptBuilder';
import { findModel, modelForEndpoint, pickEndpoint } from '@/lib/models';
import {
  generateRequestSchema,
  type GenerateResponse,
  type JobStatusResponse,
} from '@/lib/schemas/generation';
import type { StorageService } from '../storage/StorageService';
import { ProviderError, type GenerationProvider } from './GenerationProvider';
import { findSavedOutput, saveOutput, storeGeneratedFile } from './outputs';

// The work behind POST /api/generate and GET /api/generate/<jobId>. Providers and storage are
// passed in, so these are unit-tested with fakes.

export interface GenerationDeps {
  /** The adapter for a provider, or null when its keys aren't set. */
  providerFor: (id: ProviderId) => GenerationProvider | null;
  storage: StorageService;
  fetchFile?: typeof fetch;
  /**
   * Rate limit and daily cap (Phase 9): records the request, or returns the message for the limit
   * it would break. Called only for valid requests, right before the provider is paid.
   */
  claim?: (provider: ProviderId, modelId: string) => Promise<string | null>;
}

type Answer<T> = { status: number; body: T | { error: string } };

const fail = (status: number, error: string) => ({ status, body: { error } });
const noKey = (id: ProviderId) =>
  fail(503, GENERATION_ERRORS.noKey(providerLabel(id), providerEnvKeys(id)));

/** Checks the request, builds the prompt, reads the reference files, and sends the job. */
export async function handleGenerate(
  raw: unknown,
  { providerFor, storage, claim }: GenerationDeps,
): Promise<Answer<GenerateResponse>> {
  const parsed = generateRequestSchema.safeParse(raw);
  if (!parsed.success || !isSafeId(parsed.data.projectId)) {
    return fail(400, GENERATION_ERRORS.badRequest);
  }
  const req = parsed.data;
  const type = OUTPUT_TYPES.find((t) => t.id === req.outputType);
  const kind = OUTPUT_ASSET_KIND[req.outputType];
  if (!type?.available || !kind) return fail(400, GENERATION_ERRORS.unavailableType);
  const model = findModel(req.modelId);
  if (!model?.outputTypes.includes(req.outputType)) {
    return fail(400, GENERATION_ERRORS.unknownModel);
  }
  const provider = providerFor(model.provider);
  if (!provider) return noKey(model.provider);

  // Every image must be an image file of this project.
  for (const image of req.images) {
    const ok =
      isValidFileKey(image.fileKey) &&
      projectIdOfKey(image.fileKey) === req.projectId &&
      mimeTypeForKey(image.fileKey)?.startsWith('image/');
    if (!ok) return fail(400, GENERATION_ERRORS.badRequest);
  }
  const picked = pickEndpoint(model, req.images.length, req.outputType);
  if (!picked) return fail(400, GENERATION_ERRORS.needsImage);

  const { prompt, shortened } = buildPrompt(
    promptInputFromRequest(req, picked.imagesUsed),
    model.promptMaxChars,
  );

  const images: Blob[] = [];
  for (const image of req.images.slice(0, picked.imagesUsed)) {
    const file = await storage.get(image.fileKey);
    if (!file) return fail(400, GENERATION_ERRORS.missingFile(image.name));
    const bytes = await new Response(file.body).arrayBuffer();
    images.push(new Blob([bytes], { type: mimeTypeForKey(image.fileKey)! }));
  }

  const limited = await claim?.(model.provider, model.id);
  if (limited) return fail(429, limited);

  try {
    const { jobId, file } = await provider.submit({
      model,
      endpoint: picked.endpoint,
      prompt,
      images,
      aspectRatio: req.aspectRatio,
      durationSeconds: req.durationSeconds,
      // Only loops end on their first frame; commercials don't.
      loop: req.outputType === 'video_loop' && req.loop,
    });
    // Synchronous providers finished already: store the file so the first check finds it.
    if (file) await storeGeneratedFile(file, { projectId: req.projectId, jobId, kind }, storage);
    return {
      status: 202,
      body: {
        jobId,
        endpointId: picked.endpoint.id,
        prompt,
        promptShortened: shortened,
        imagesSent: picked.imagesUsed,
      },
    };
  } catch (error) {
    if (error instanceof ProviderError) return fail(error.status, error.message);
    return fail(502, GENERATION_ERRORS.unreachable(providerLabel(model.provider)));
  }
}

export interface JobQuery {
  jobId: string;
  modelId: string | null;
  endpointId: string | null;
  projectId: string | null;
  outputType: string | null;
}

/**
 * Where a job is. When it has finished, its file is copied into storage (once) and returned.
 * A 502 means "couldn't check right now"; the browser checks again.
 */
export async function handleJobStatus(
  query: JobQuery,
  { providerFor, storage, fetchFile }: GenerationDeps,
): Promise<Answer<JobStatusResponse>> {
  const { jobId, modelId, endpointId, projectId, outputType } = query;
  const kind = outputType
    ? OUTPUT_ASSET_KIND[outputType as keyof typeof OUTPUT_ASSET_KIND]
    : undefined;
  const model = modelId && endpointId ? modelForEndpoint(modelId, endpointId) : undefined;
  if (!isFileId(jobId) || !projectId || !isSafeId(projectId) || !kind || !model || !endpointId) {
    return fail(400, GENERATION_ERRORS.badRequest);
  }

  // A stored result needs no provider (and no key).
  const saved = await findSavedOutput(storage, projectId, jobId, kind);
  if (saved) return { status: 200, body: { status: 'succeeded', file: saved } };

  const provider = providerFor(model.provider);
  if (!provider) return noKey(model.provider);

  try {
    const state = await provider.check(endpointId, jobId);
    if (state.state === 'queued') {
      return { status: 200, body: { status: 'queued', position: state.position } };
    }
    if (state.state === 'running') return { status: 200, body: { status: 'running' } };
    if (state.state === 'failed') {
      return { status: 200, body: { status: 'failed', error: state.error } };
    }
    try {
      const file = await saveOutput(state.output, { projectId, jobId, kind }, storage, fetchFile);
      return { status: 200, body: { status: 'succeeded', file } };
    } catch (error) {
      const message = error instanceof ProviderError ? error.message : GENERATION_ERRORS.badOutput;
      return { status: 200, body: { status: 'failed', error: message } };
    }
  } catch (error) {
    if (error instanceof ProviderError) return fail(error.status, error.message);
    return fail(502, GENERATION_ERRORS.unreachable(providerLabel(model.provider)));
  }
}

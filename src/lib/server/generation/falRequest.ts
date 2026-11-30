import { GENERATION_ERRORS } from '@config/generation_config';
import { providerEnvKeys, providerLabel } from '@config/providers_config';
import type { GenerationRequest, ProviderOutput } from './GenerationProvider';

// Pure helpers for the fal.ai adapter: request input, result parsing, and error messages.
// Kept apart from the client so they're unit-tested without the network.

/** fal.ai input for a request whose images were uploaded to `imageUrls`. */
export function falInput(
  request: Pick<
    GenerationRequest,
    'model' | 'endpoint' | 'prompt' | 'aspectRatio' | 'durationSeconds' | 'loop'
  >,
  imageUrls: string[],
): Record<string, unknown> {
  const { model, endpoint } = request;
  const input: Record<string, unknown> = { ...model.input, prompt: request.prompt };

  if (endpoint.imageField && imageUrls.length) {
    input[endpoint.imageField] = endpoint.imageField === 'image_urls' ? imageUrls : imageUrls[0];
  }

  // An endpoint can override the model's aspect field (null: it takes none).
  const aspectField = endpoint.aspect === undefined ? model.aspect : endpoint.aspect;
  const aspect = aspectField?.values[request.aspectRatio];
  if (aspectField && aspect) input[aspectField.field] = aspect;

  if (model.video) {
    const seconds = request.durationSeconds;
    const duration =
      seconds && model.video.durations.includes(seconds) ? seconds : model.video.durations[0];
    // fal's video endpoints take the length as a string ("5").
    input[model.video.durationField] = String(duration);
    if (request.loop && imageUrls[0]) input[model.video.endImageField] = imageUrls[0];
  }
  return input;
}

interface FalFile {
  url?: unknown;
  content_type?: unknown;
  width?: unknown;
  height?: unknown;
}

const num = (v: unknown) => (typeof v === 'number' && v > 0 ? Math.round(v) : undefined);
const str = (v: unknown) => (typeof v === 'string' && v ? v : undefined);

/**
 * The first file in a fal.ai result (`images[0]`, `image`, or `video`), or why there isn't one.
 */
export function falOutput(data: unknown): ProviderOutput | { error: string } {
  const result = (data ?? {}) as {
    images?: FalFile[];
    image?: FalFile;
    video?: FalFile;
    has_nsfw_concepts?: unknown[];
  };
  if (Array.isArray(result.has_nsfw_concepts) && result.has_nsfw_concepts[0] === true) {
    return { error: GENERATION_ERRORS.blocked };
  }
  const file = result.images?.[0] ?? result.image ?? result.video;
  const url = str(file?.url);
  if (!file || !url) return { error: GENERATION_ERRORS.noOutput };
  return {
    url,
    mimeType: str(file.content_type),
    width: num(file.width),
    height: num(file.height),
  };
}

const FAL = providerLabel('fal');

/** A message that is safe to show for an error thrown by the fal.ai client. */
export function falErrorMessage(error: unknown): { message: string; status: number } {
  const e = error as { status?: unknown; body?: { detail?: unknown } } | null;
  if (!e || typeof e.status !== 'number') {
    return { message: GENERATION_ERRORS.unreachable(FAL), status: 502 };
  }
  const detail = e.body?.detail;
  let said: string | undefined;
  if (typeof detail === 'string') said = detail;
  else if (Array.isArray(detail)) {
    said = detail
      .map((d) => (d && typeof d === 'object' && 'msg' in d ? String(d.msg) : ''))
      .filter(Boolean)
      .join('; ');
  }
  // fal's own reason comes first: a 403 can mean a locked account (e.g. no balance), not a bad key.
  if (said) return { message: GENERATION_ERRORS.providerSaid(FAL, said), status: 502 };
  if (e.status === 401 || e.status === 403) {
    return { message: GENERATION_ERRORS.rejectedKey(FAL, providerEnvKeys('fal')), status: 502 };
  }
  return { message: GENERATION_ERRORS.providerFailed(FAL, e.status), status: 502 };
}

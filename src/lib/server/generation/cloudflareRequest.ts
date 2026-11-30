import { GENERATION_ERRORS } from '@config/generation_config';
import { providerEnvKeys, providerLabel } from '@config/providers_config';
import type { GeneratedFile, GenerationRequest } from './GenerationProvider';

// Pure helpers for the Cloudflare Workers AI adapter: request body, response parsing, and error
// messages. Kept apart from the network so they're unit-tested.

const CF = providerLabel('cloudflare');

export interface ReferenceImage {
  data: Uint8Array;
  mimeType: string;
}

export type CloudflareBody =
  { kind: 'json'; json: Record<string, unknown> } | { kind: 'multipart'; form: FormData };

/**
 * The request body for a Workers AI model. FLUX.2 takes multipart form data (even with no
 * images): prompt, width, height, and `input_image_0`…; FLUX.1 [schnell] takes JSON.
 */
export function cloudflareBody(
  request: Pick<GenerationRequest, 'model' | 'endpoint' | 'prompt' | 'aspectRatio'>,
  images: ReferenceImage[],
): CloudflareBody {
  const { model, endpoint } = request;
  const fields: Record<string, unknown> = { ...model.input, prompt: request.prompt };
  const size = model.sizes?.[request.aspectRatio];
  if (size) Object.assign(fields, size);

  if (model.requestFormat !== 'multipart') return { kind: 'json', json: fields };

  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.set(key, String(value));
  if (endpoint.imageField === 'input_image_n') {
    images.slice(0, endpoint.maxImages).forEach((image, i) => {
      const name = `input_image_${i}`;
      form.set(name, new Blob([image.data as BlobPart], { type: image.mimeType }), name);
    });
  }
  return { kind: 'multipart', form };
}

/** The image type from a file's first bytes (Cloudflare doesn't always say). */
export function sniffImageType(data: Uint8Array): string | null {
  const starts = (...bytes: number[]) => bytes.every((b, i) => data[i] === b);
  if (starts(0x89, 0x50, 0x4e, 0x47)) return 'image/png';
  if (starts(0xff, 0xd8, 0xff)) return 'image/jpeg';
  if (starts(0x52, 0x49, 0x46, 0x46) && String.fromCharCode(...data.slice(8, 12)) === 'WEBP') {
    return 'image/webp';
  }
  return null;
}

interface Envelope {
  success?: boolean;
  errors?: { message?: unknown }[];
  result?: { image?: unknown } | null;
  image?: unknown;
}

function errorText(body: Envelope | null): string | undefined {
  const messages = (body?.errors ?? [])
    .map((e) => (typeof e?.message === 'string' ? e.message : ''))
    .filter(Boolean);
  return messages.length ? messages.join('; ') : undefined;
}

function parseJson(bytes: Uint8Array): Envelope | null {
  try {
    return JSON.parse(new TextDecoder().decode(bytes)) as Envelope;
  } catch {
    return null;
  }
}

/**
 * The image in a successful Workers AI answer: JSON `{ result: { image: <base64> } }` (most
 * models), or the image bytes themselves. Anything else explains what went wrong.
 */
export function parseCloudflareResult(
  contentType: string,
  bytes: Uint8Array,
): Omit<GeneratedFile, 'width' | 'height'> | { error: string } {
  if (contentType.startsWith('image/')) {
    const mimeType = sniffImageType(bytes);
    return mimeType ? { data: bytes, mimeType } : { error: GENERATION_ERRORS.badOutput };
  }
  const body = parseJson(bytes);
  if (!body) return { error: GENERATION_ERRORS.noOutput };
  const said = errorText(body);
  if (body.success === false || said) {
    return { error: GENERATION_ERRORS.providerSaid(CF, said ?? GENERATION_ERRORS.noOutput) };
  }
  const image = body.result?.image ?? body.image;
  if (typeof image !== 'string' || !image) return { error: GENERATION_ERRORS.noOutput };
  const data = new Uint8Array(Buffer.from(image, 'base64'));
  const mimeType = sniffImageType(data);
  return mimeType ? { data, mimeType } : { error: GENERATION_ERRORS.badOutput };
}

/** A message that is safe to show for a failed Workers AI response (`status` ≥ 400). */
export function cloudflareErrorMessage(status: number, bytes: Uint8Array): string {
  const said = errorText(parseJson(bytes));
  // Cloudflare's own reason first (e.g. the daily free allowance is used up).
  if (said) return GENERATION_ERRORS.providerSaid(CF, said);
  if (status === 401 || status === 403) {
    return GENERATION_ERRORS.rejectedKey(CF, providerEnvKeys('cloudflare'));
  }
  return GENERATION_ERRORS.providerFailed(CF, status);
}

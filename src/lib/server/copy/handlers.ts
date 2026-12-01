import { GENERATION_ERRORS } from '@config/generation_config';
import {
  AD_TEXT_MAX,
  COPY_IMAGE_JPEG_QUALITY,
  COPY_IMAGE_MAX_SIDE,
  COPY_SYSTEM_PROMPT,
} from '@config/promo_config';
import { providerEnvKeys, providerLabel } from '@config/providers_config';
import { isSafeId, isValidFileKey, mimeTypeForKey, projectIdOfKey } from '@/lib/files/fileKeys';
import { buildCopyPrompt, copyInputFromRequest } from '@/lib/generation/promptBuilder';
import { findModel, maxReferenceImages } from '@/lib/models';
import {
  adTextSchema,
  copyRequestSchema,
  type AdText,
  type CopyResponse,
} from '@/lib/schemas/generation';
import { ProviderError } from '../generation/GenerationProvider';
import { jpegWithin } from '../generation/images';
import type { StorageService } from '../storage/StorageService';
import type { TextImage, TextProvider } from './TextProvider';

// The work behind POST /api/copy. The provider and storage are passed in, so this is unit-tested
// with fakes.

export interface CopyDeps {
  /** Claude's adapter, or null when ANTHROPIC_API_KEY isn't set. */
  textProvider: () => TextProvider | null;
  storage: StorageService;
  /** Shrinks and encodes a reference image (sharp by default). */
  prepareImage?: (data: Uint8Array) => Promise<TextImage>;
  /** Rate limit and daily cap (Phase 9); see GenerationDeps.claim. */
  claim?: (modelId: string) => Promise<string | null>;
}

type Answer<T> = { status: number; body: T | { error: string } };
const fail = (status: number, error: string) => ({ status, body: { error } });

const defaultPrepare = async (data: Uint8Array): Promise<TextImage> => {
  const jpeg = await jpegWithin(data, COPY_IMAGE_MAX_SIDE, COPY_IMAGE_JPEG_QUALITY);
  return { data: Buffer.from(jpeg).toString('base64'), mediaType: 'image/jpeg' };
};

// The Ad Composer's fields (adTextSchema), as the JSON schema Claude must follow.
const AD_TEXT_FIELDS = Object.keys(adTextSchema.shape);
export const AD_TEXT_JSON_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: Object.fromEntries(AD_TEXT_FIELDS.map((f) => [f, { type: 'string' }])),
  required: AD_TEXT_FIELDS,
  additionalProperties: false,
};

/** Claude's JSON for the Ad Composer, trimmed to the composer's limits. */
export function parseAdText(text: string): AdText {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new ProviderError(GENERATION_ERRORS.copyEmpty, 502);
  }
  const parsed = adTextSchema.safeParse(raw);
  if (!parsed.success) throw new ProviderError(GENERATION_ERRORS.copyEmpty, 502);
  const cut = (s: string, max: number) => s.trim().slice(0, max);
  return {
    headline: cut(parsed.data.headline, AD_TEXT_MAX.headline),
    subline: cut(parsed.data.subline, AD_TEXT_MAX.subline),
    cta: cut(parsed.data.cta, AD_TEXT_MAX.cta),
  };
}

/** Checks the request, builds the prompt, attaches the reference images, and asks Claude. */
export async function handleCopy(
  raw: unknown,
  { textProvider, storage, prepareImage = defaultPrepare, claim }: CopyDeps,
): Promise<Answer<CopyResponse>> {
  const parsed = copyRequestSchema.safeParse(raw);
  if (!parsed.success || !isSafeId(parsed.data.projectId)) {
    return fail(400, GENERATION_ERRORS.badRequest);
  }
  const req = parsed.data;
  const model = findModel(req.modelId);
  if (!model?.outputTypes.includes('text')) return fail(400, GENERATION_ERRORS.unknownModel);
  const provider = textProvider();
  if (!provider) {
    return fail(
      503,
      GENERATION_ERRORS.noKey(providerLabel(model.provider), providerEnvKeys(model.provider)),
    );
  }

  for (const image of req.images) {
    const ok =
      isValidFileKey(image.fileKey) &&
      projectIdOfKey(image.fileKey) === req.projectId &&
      mimeTypeForKey(image.fileKey)?.startsWith('image/');
    if (!ok) return fail(400, GENERATION_ERRORS.badRequest);
  }
  const imagesUsed = Math.min(req.images.length, maxReferenceImages(model));
  const { prompt } = buildCopyPrompt(copyInputFromRequest(req, imagesUsed), model.promptMaxChars);

  const images: TextImage[] = [];
  for (const image of req.images.slice(0, imagesUsed)) {
    const file = await storage.get(image.fileKey);
    if (!file) return fail(400, GENERATION_ERRORS.missingFile(image.name));
    const bytes = new Uint8Array(await new Response(file.body).arrayBuffer());
    try {
      images.push(await prepareImage(bytes));
    } catch {
      return fail(400, GENERATION_ERRORS.missingFile(image.name));
    }
  }

  const limited = await claim?.(model.id);
  if (limited) return fail(429, limited);

  const overlay = req.copyKindId === 'overlay';
  try {
    const text = await provider.write({
      modelId: model.id,
      system: COPY_SYSTEM_PROMPT,
      prompt,
      images,
      jsonSchema: overlay ? AD_TEXT_JSON_SCHEMA : undefined,
    });
    if (!overlay) return { status: 200, body: { text, prompt, imagesSent: imagesUsed } };
    const ad = parseAdText(text);
    return {
      status: 200,
      body: {
        text: [ad.headline, ad.subline, ad.cta].join('\n'),
        ad,
        prompt,
        imagesSent: imagesUsed,
      },
    };
  } catch (error) {
    if (error instanceof ProviderError) return fail(error.status, error.message);
    return fail(502, GENERATION_ERRORS.unreachable(providerLabel(model.provider)));
  }
}

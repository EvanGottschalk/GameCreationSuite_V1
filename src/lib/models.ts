import type { AspectRatioId, OutputTypeId } from '@config/generation_config';
import {
  DEFAULT_MODELS,
  MODELS,
  providerLabel,
  type ModelEndpoint,
  type ModelInfo,
} from '@config/providers_config';

/** Models that can produce `outputType`, in catalog order. */
export function modelsFor(outputType: OutputTypeId): ModelInfo[] {
  return MODELS.filter((m) => m.outputTypes.includes(outputType));
}

export function findModel(id: string): ModelInfo | undefined {
  return MODELS.find((m) => m.id === id);
}

/**
 * The model to use for `outputType`. The first choice that exists in the catalog and supports the
 * output type wins: the project's override, then the app setting, then DEFAULT_MODELS, then the
 * first catalog model. Returns undefined when no model supports the type.
 */
export function resolveModel(
  outputType: OutputTypeId,
  ...choices: (Partial<Record<string, string>> | undefined)[]
): ModelInfo | undefined {
  const candidates = modelsFor(outputType);
  const ids = [...choices.map((c) => c?.[outputType]), DEFAULT_MODELS[outputType]];
  for (const id of ids) {
    const match = id && candidates.find((m) => m.id === id);
    if (match) return match;
  }
  return candidates[0];
}

/** Select options for models, grouped under their provider's name. */
export function modelOptions(models: ModelInfo[]) {
  return models.map((m) => ({ value: m.id, label: m.label, group: providerLabel(m.provider) }));
}

/**
 * The model's endpoints that serve `outputType`. An endpoint limited with `for` serves only those
 * types, so without an output type it's left out.
 */
export function endpointsFor(model: ModelInfo, outputType?: OutputTypeId): ModelEndpoint[] {
  return model.endpoints.filter((e) => !e.for || (!!outputType && e.for.includes(outputType)));
}

/** Most reference images any of the model's endpoints accepts (0: text only). */
export function maxReferenceImages(model: ModelInfo, outputType?: OutputTypeId): number {
  return Math.max(0, ...endpointsFor(model, outputType).map((e) => e.maxImages));
}

/** Fewest reference images the model needs (1 for image-to-video loops). */
export function minReferenceImages(model: ModelInfo, outputType?: OutputTypeId): number {
  return Math.min(...endpointsFor(model, outputType).map((e) => e.minImages));
}

/**
 * The endpoint for `imageCount` ticked images, and how many of them are sent. More images than
 * the model takes are cut to its maximum. Null when the model needs more images than there are.
 */
export function pickEndpoint(
  model: ModelInfo,
  imageCount: number,
  outputType?: OutputTypeId,
): { endpoint: ModelEndpoint; imagesUsed: number } | null {
  const used = Math.min(imageCount, maxReferenceImages(model, outputType));
  const endpoint = endpointsFor(model, outputType).find(
    (e) => used >= e.minImages && used <= e.maxImages,
  );
  return endpoint ? { endpoint, imagesUsed: used } : null;
}

/**
 * True if the endpoint makes `aspect` itself, rather than the nearest shape it offers (or its
 * default). Cloudflare sizes are compared by ratio; fal values that name another ratio don't match.
 */
export function makesExactly(
  model: ModelInfo,
  endpoint: ModelEndpoint,
  aspect: AspectRatioId,
): boolean {
  if (aspect === 'auto') return true;
  const [w, h] = aspect.split(':').map(Number);
  if (model.sizes) {
    const size = model.sizes[aspect];
    return !!size && Math.abs(size.width / size.height - w / h) < 0.01;
  }
  const field = endpoint.aspect === undefined ? model.aspect : endpoint.aspect;
  const value = field?.values[aspect];
  if (!value) return false;
  return typeof value !== 'string' || !value.includes(':') || value === aspect;
}

/** The model an endpoint id belongs to (endpoint ids come back from the browser when polling). */
export function modelForEndpoint(modelId: string, endpointId: string): ModelInfo | undefined {
  const model = findModel(modelId);
  return model?.endpoints.some((e) => e.id === endpointId) ? model : undefined;
}

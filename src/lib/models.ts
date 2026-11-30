import type { OutputTypeId } from '@config/generation_config';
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

/** Most reference images any of the model's endpoints accepts (0: text only). */
export function maxReferenceImages(model: ModelInfo): number {
  return Math.max(0, ...model.endpoints.map((e) => e.maxImages));
}

/** Fewest reference images the model needs (1 for image-to-video models). */
export function minReferenceImages(model: ModelInfo): number {
  return Math.min(...model.endpoints.map((e) => e.minImages));
}

/**
 * The endpoint for `imageCount` ticked images, and how many of them are sent. More images than
 * the model takes are cut to its maximum. Null when the model needs more images than there are.
 */
export function pickEndpoint(
  model: ModelInfo,
  imageCount: number,
): { endpoint: ModelEndpoint; imagesUsed: number } | null {
  const used = Math.min(imageCount, maxReferenceImages(model));
  const endpoint = model.endpoints.find((e) => used >= e.minImages && used <= e.maxImages);
  return endpoint ? { endpoint, imagesUsed: used } : null;
}

/** The model an endpoint id belongs to (endpoint ids come back from the browser when polling). */
export function modelForEndpoint(modelId: string, endpointId: string): ModelInfo | undefined {
  const model = findModel(modelId);
  return model?.endpoints.some((e) => e.id === endpointId) ? model : undefined;
}

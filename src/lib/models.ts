import type { OutputTypeId } from '@config/generation_config';
import { DEFAULT_MODELS, MODELS, type ModelInfo } from '@config/providers_config';

/** Models that can produce `outputType`, in catalog order. */
export function modelsFor(outputType: OutputTypeId): ModelInfo[] {
  return MODELS.filter((m) => m.outputTypes.includes(outputType));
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

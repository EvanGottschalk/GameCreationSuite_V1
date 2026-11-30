import Anthropic from '@anthropic-ai/sdk';
import { GENERATION_ERRORS } from '@config/generation_config';
import {
  COPY_EFFORT,
  COPY_FALLBACK_BETA,
  COPY_FALLBACK_MODELS,
  COPY_MAX_TOKENS,
  COPY_TIMEOUT_MS,
} from '@config/promo_config';
import { providerEnvKeys, providerLabel } from '@config/providers_config';
import { ProviderError } from '../generation/GenerationProvider';
import type { TextProvider, TextRequest } from './TextProvider';

const CLAUDE = providerLabel('anthropic');

/** A message that is safe to show for an error thrown by the Anthropic SDK. */
export function anthropicErrorMessage(error: unknown): ProviderError {
  if (
    error instanceof Anthropic.AuthenticationError ||
    error instanceof Anthropic.PermissionDeniedError
  ) {
    return new ProviderError(
      GENERATION_ERRORS.rejectedKey(CLAUDE, providerEnvKeys('anthropic')),
      502,
    );
  }
  if (error instanceof Anthropic.APIConnectionError) {
    return new ProviderError(GENERATION_ERRORS.unreachable(CLAUDE), 502);
  }
  if (error instanceof Anthropic.APIError) {
    const said = (error.error as { error?: { message?: unknown } } | undefined)?.error?.message;
    return new ProviderError(
      typeof said === 'string' && said
        ? GENERATION_ERRORS.providerSaid(CLAUDE, said)
        : GENERATION_ERRORS.providerFailed(CLAUDE, error.status ?? 502),
      502,
    );
  }
  return new ProviderError(GENERATION_ERRORS.unreachable(CLAUDE), 502);
}

/** The text of a finished response, or the reason there is none. */
export function responseText(response: {
  stop_reason: string | null;
  content: { type: string; text?: string }[];
}): string {
  if (response.stop_reason === 'refusal') {
    throw new ProviderError(GENERATION_ERRORS.copyRefused, 422);
  }
  if (response.stop_reason === 'max_tokens') {
    throw new ProviderError(GENERATION_ERRORS.copyCutOff, 422);
  }
  const text = response.content
    .flatMap((b) => (b.type === 'text' && b.text ? [b.text] : []))
    .join('')
    .trim();
  if (!text) throw new ProviderError(GENERATION_ERRORS.copyEmpty, 502);
  return text;
}

/**
 * Claude through the Anthropic SDK. Opus and Sonnet requests opt into server-side fallbacks, so a
 * declined request is retried on a suitable model within the same call.
 */
export function createAnthropicProvider(apiKey: string, client?: Anthropic): TextProvider {
  const anthropic = client ?? new Anthropic({ apiKey, timeout: COPY_TIMEOUT_MS });
  return {
    async write({ modelId, system, prompt, images, jsonSchema }: TextRequest) {
      const fallback = COPY_FALLBACK_MODELS.includes(modelId);
      try {
        const response = await anthropic.beta.messages.create({
          model: modelId,
          max_tokens: COPY_MAX_TOKENS,
          system,
          ...(fallback ? { betas: [COPY_FALLBACK_BETA], fallbacks: 'default' as const } : {}),
          output_config: {
            effort: COPY_EFFORT,
            ...(jsonSchema ? { format: { type: 'json_schema' as const, schema: jsonSchema } } : {}),
          },
          messages: [
            {
              role: 'user',
              content: [
                ...images.map((image) => ({
                  type: 'image' as const,
                  source: {
                    type: 'base64' as const,
                    media_type: image.mediaType,
                    data: image.data,
                  },
                })),
                { type: 'text' as const, text: prompt },
              ],
            },
          ],
        });
        return responseText(response);
      } catch (error) {
        if (error instanceof ProviderError) throw error;
        throw anthropicErrorMessage(error);
      }
    },
  };
}

/** A reference image for a text model, already shrunk and encoded. */
export interface TextImage {
  /** Base64, without a data: prefix. */
  data: string;
  mediaType: 'image/jpeg' | 'image/png';
}

export interface TextRequest {
  modelId: string;
  system: string;
  prompt: string;
  images: TextImage[];
  /** Ask for JSON matching this schema instead of prose. */
  jsonSchema?: Record<string, unknown>;
}

/**
 * An AI provider that writes text: Anthropic's Claude (anthropicProvider.ts). Throws a
 * ProviderError (src/lib/server/generation/GenerationProvider.ts) with a message that is safe to
 * show.
 */
export interface TextProvider {
  write(request: TextRequest): Promise<string>;
}

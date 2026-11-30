import type { AspectRatioId } from '@config/generation_config';
import type { ModelEndpoint, ModelInfo } from '@config/providers_config';

/** A provider-neutral request: what to run and with what. Built by the generate handler. */
export interface GenerationRequest {
  model: ModelInfo;
  endpoint: ModelEndpoint;
  prompt: string;
  /** Reference images, in order (already cut to what the endpoint takes). */
  images: Blob[];
  aspectRatio: AspectRatioId;
  durationSeconds?: number;
  /** Video loops: end on the first frame. */
  loop: boolean;
}

/** A finished result before it's copied into our storage. */
export interface ProviderOutput {
  url: string;
  mimeType?: string;
  width?: number;
  height?: number;
}

export type ProviderJobState =
  | { state: 'queued'; position?: number }
  | { state: 'running' }
  | { state: 'succeeded'; output: ProviderOutput }
  | { state: 'failed'; error: string };

/**
 * An AI provider that runs generation jobs. fal.ai is the first (falProvider.ts); others plug in
 * behind the same interface.
 */
export interface GenerationProvider {
  /** Uploads the reference images, queues the job, and returns the provider's job id. */
  submit(request: GenerationRequest): Promise<string>;
  /** Where a job is. A job the provider ran but couldn't finish is `failed`, not thrown. */
  check(endpointId: string, jobId: string): Promise<ProviderJobState>;
}

/**
 * A provider error with a message that is safe to show. `status` is the HTTP status the route
 * answers with.
 */
export class ProviderError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'ProviderError';
  }
}

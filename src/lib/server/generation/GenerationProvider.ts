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

/** A finished result before it's copied into our storage: a link to download (fal)… */
export interface ProviderOutput {
  url: string;
  mimeType?: string;
  width?: number;
  height?: number;
}

/** …or the file itself, for providers that answer right away (Cloudflare). */
export interface GeneratedFile {
  data: Uint8Array;
  mimeType: string;
  width?: number;
  height?: number;
}

export interface SubmitResult {
  jobId: string;
  /** Set when the provider finished during the request; it's stored under `jobId` at once. */
  file?: GeneratedFile;
}

export type ProviderJobState =
  | { state: 'queued'; position?: number }
  | { state: 'running' }
  | { state: 'succeeded'; output: ProviderOutput }
  | { state: 'failed'; error: string };

/**
 * An AI provider that runs generation jobs: fal.ai (falProvider.ts, queued) and Cloudflare Workers
 * AI (cloudflareProvider.ts, answers right away). Others plug in behind the same interface.
 */
export interface GenerationProvider {
  /**
   * Sends the job. Queued providers return their job id; synchronous ones also return the file
   * (with a job id they make up), which the handler stores so later checks find it.
   */
  submit(request: GenerationRequest): Promise<SubmitResult>;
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

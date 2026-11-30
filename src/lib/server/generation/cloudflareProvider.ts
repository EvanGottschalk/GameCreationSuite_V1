import { UPLOAD_RULES } from '@config/assets_config';
import { GENERATION_ERRORS } from '@config/generation_config';
import { CLOUDFLARE_TIMEOUT_MS, cloudflareRunUrl, providerLabel } from '@config/providers_config';
import {
  cloudflareBody,
  cloudflareErrorMessage,
  parseCloudflareResult,
  type ReferenceImage,
} from './cloudflareRequest';
import { ProviderError, type GenerationProvider } from './GenerationProvider';
import { fitWithin, imageSize } from './images';

/**
 * Cloudflare Workers AI through its REST API. It answers synchronously, so `submit` returns the
 * finished image (with a job id made here) and the handler stores it right away; `check` is only
 * reached if that stored file has gone missing. Server-side only: the token never leaves here.
 */
export function createCloudflareProvider(
  accountId: string,
  token: string,
  fetchImpl: typeof fetch = fetch,
): GenerationProvider {
  const label = providerLabel('cloudflare');

  return {
    async submit(request) {
      const maxSide = request.model.referenceMaxSide;
      const images: ReferenceImage[] = await Promise.all(
        request.images.map(async (blob) => {
          const data = new Uint8Array(await blob.arrayBuffer());
          return maxSide ? fitWithin(data, maxSide) : { data, mimeType: blob.type };
        }),
      );
      const body = cloudflareBody(request, images);

      let res: Response;
      try {
        res = await fetchImpl(cloudflareRunUrl(accountId, request.endpoint.id), {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            // fetch sets the multipart boundary itself.
            ...(body.kind === 'json' ? { 'Content-Type': 'application/json' } : {}),
          },
          body: body.kind === 'json' ? JSON.stringify(body.json) : body.form,
          signal: AbortSignal.timeout(CLOUDFLARE_TIMEOUT_MS),
        });
      } catch {
        throw new ProviderError(GENERATION_ERRORS.unreachable(label), 502);
      }

      const bytes = new Uint8Array(await res.arrayBuffer());
      if (!res.ok) throw new ProviderError(cloudflareErrorMessage(res.status, bytes), 502);

      const result = parseCloudflareResult(res.headers.get('content-type') ?? '', bytes);
      if ('error' in result) throw new ProviderError(result.error, 502);
      if (!(result.mimeType in UPLOAD_RULES.image.types)) {
        throw new ProviderError(GENERATION_ERRORS.badOutput, 502);
      }
      if (result.data.byteLength > UPLOAD_RULES.image.maxBytes) {
        throw new ProviderError(GENERATION_ERRORS.badOutput, 502);
      }
      return {
        jobId: crypto.randomUUID(),
        file: { ...result, ...(await imageSize(result.data)) },
      };
    },

    async check() {
      return { state: 'failed', error: GENERATION_ERRORS.lostResult };
    },
  };
}

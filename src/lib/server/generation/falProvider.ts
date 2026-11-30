import { createFalClient } from '@fal-ai/client';
import { GENERATION_ERRORS } from '@config/generation_config';
import { providerLabel } from '@config/providers_config';
import { falErrorMessage, falInput, falOutput } from './falRequest';
import {
  ProviderError,
  type GenerationProvider,
  type ProviderJobState,
} from './GenerationProvider';

/**
 * fal.ai through its queue API (@fal-ai/client). Reference images are uploaded to fal's storage
 * first, because fal can't reach files on this server. Server-side only: `key` is FAL_KEY.
 */
export function createFalProvider(key: string): GenerationProvider {
  const fal = createFalClient({ credentials: key });

  return {
    async submit(request) {
      try {
        const imageUrls = await Promise.all(request.images.map((blob) => fal.storage.upload(blob)));
        const { request_id } = await fal.queue.submit(request.endpoint.id, {
          input: falInput(request, imageUrls),
        });
        return { jobId: request_id };
      } catch (error) {
        const { message, status } = falErrorMessage(error);
        throw new ProviderError(message, status);
      }
    },

    async check(endpointId, jobId): Promise<ProviderJobState> {
      let status;
      try {
        status = await fal.queue.status(endpointId, { requestId: jobId });
      } catch (error) {
        const { message, status: code } = falErrorMessage(error);
        // fal doesn't know the job: it won't ever finish.
        if ((error as { status?: number }).status === 404)
          return { state: 'failed', error: message };
        throw new ProviderError(message, code);
      }
      if (status.status === 'IN_QUEUE') return { state: 'queued', position: status.queue_position };
      if (status.status === 'IN_PROGRESS') return { state: 'running' };

      const failure = (status as { error?: unknown }).error;
      if (typeof failure === 'string' && failure) {
        return {
          state: 'failed',
          error: GENERATION_ERRORS.providerSaid(providerLabel('fal'), failure),
        };
      }
      try {
        const { data } = await fal.queue.result(endpointId, { requestId: jobId });
        const output = falOutput(data);
        return 'error' in output
          ? { state: 'failed', error: output.error }
          : { state: 'succeeded', output };
      } catch (error) {
        const { message } = falErrorMessage(error);
        const code = (error as { status?: unknown }).status;
        // A 4xx/5xx from the result means the job itself failed; no status means we couldn't
        // reach fal, so the browser should simply check again.
        if (typeof code === 'number') return { state: 'failed', error: message };
        throw new ProviderError(message, 502);
      }
    },
  };
}

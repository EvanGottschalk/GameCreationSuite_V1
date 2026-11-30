import { GENERATE_ROUTE, GENERATION_ERRORS, JOB_QUERY } from '@config/generation_config';
import { COPY_ROUTE } from '@config/promo_config';
import type {
  CopyRequest,
  CopyResponse,
  GenerateRequest,
  GenerateResponse,
  GenerationJob,
  JobStatusResponse,
} from '@/lib/schemas/generation';

// Browser calls to the generate routes. Errors carry messages that are safe to show.

/** Queues a generation. Throws an Error whose message explains what went wrong. */
export async function submitGeneration(body: GenerateRequest): Promise<GenerateResponse> {
  let res: Response;
  try {
    res = await fetch(GENERATE_ROUTE, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error(GENERATION_ERRORS.network);
  }
  const data = (await res.json().catch(() => ({}))) as Partial<GenerateResponse> & {
    error?: string;
  };
  if (!res.ok || !data.jobId) throw new Error(data.error ?? GENERATION_ERRORS.noAnswer);
  return data as GenerateResponse;
}

/** Asks Claude for ad copy. Throws an Error whose message explains what went wrong. */
export async function writeCopy(body: CopyRequest): Promise<CopyResponse> {
  let res: Response;
  try {
    res = await fetch(COPY_ROUTE, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error(GENERATION_ERRORS.network);
  }
  const data = (await res.json().catch(() => ({}))) as Partial<CopyResponse> & {
    error?: string;
  };
  if (!res.ok || typeof data.text !== 'string') {
    throw new Error(data.error ?? GENERATION_ERRORS.noAnswer);
  }
  return data as CopyResponse;
}

/** A job that couldn't be checked right now (try again later), as opposed to one that failed. */
export class TransientCheckError extends Error {}

/** Checks a queued job. Throws TransientCheckError when the check itself didn't work. */
export async function checkGeneration(
  job: Pick<GenerationJob, 'providerJobId' | 'modelId' | 'endpointId' | 'projectId' | 'outputType'>,
): Promise<JobStatusResponse> {
  const query = new URLSearchParams({
    [JOB_QUERY.model]: job.modelId,
    [JOB_QUERY.endpoint]: job.endpointId ?? '',
    [JOB_QUERY.project]: job.projectId,
    [JOB_QUERY.type]: job.outputType,
  });
  let res: Response;
  try {
    res = await fetch(`${GENERATE_ROUTE}/${job.providerJobId}?${query}`);
  } catch {
    throw new TransientCheckError(GENERATION_ERRORS.network);
  }
  const data = (await res.json().catch(() => ({}))) as Partial<JobStatusResponse> & {
    error?: string;
  };
  if (res.ok && data.status) return data as JobStatusResponse;
  // A bad request will never succeed; anything else may on the next check.
  if (res.status === 400)
    return { status: 'failed', error: data.error ?? GENERATION_ERRORS.badRequest };
  throw new TransientCheckError(data.error ?? GENERATION_ERRORS.noAnswer);
}

import { UPLOAD_RULES } from '@config/assets_config';
import { GENERATION_ERRORS } from '@config/generation_config';
import { PROVIDER_OUTPUT_HOSTS } from '@config/providers_config';
import { makeFileKey, mimeTypeForKey, possibleKeys, type UploadKind } from '@/lib/files/fileKeys';
import type { FileRef } from '@/lib/schemas/asset';
import type { StorageService } from '../storage/StorageService';
import { ProviderError, type GeneratedFile, type ProviderOutput } from './GenerationProvider';

// Generated files are copied from the provider into our StorageService right away, because
// provider links expire. A job's file is stored as `<projectId>/<jobId>.<ext>`, so checking a
// finished job again finds the copy instead of downloading it twice.

/** True for https links on PROVIDER_OUTPUT_HOSTS (or their subdomains). */
export function isAllowedOutputUrl(url: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  const host = parsed.hostname.toLowerCase();
  return PROVIDER_OUTPUT_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
}

/** The stored copy of a job's file, if it was saved before. */
export async function findSavedOutput(
  storage: StorageService,
  projectId: string,
  jobId: string,
  kind: UploadKind,
): Promise<FileRef | null> {
  for (const key of possibleKeys(projectId, jobId, kind)) {
    const size = await storage.size(key);
    if (size !== null) return { key, mimeType: mimeTypeForKey(key)!, size };
  }
  return null;
}

/** Counts bytes and fails the stream once it passes `max`. */
function limitBytes(max: number) {
  let seen = 0;
  return new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      seen += chunk.byteLength;
      if (seen > max) controller.error(new Error('Too large'));
      else controller.enqueue(chunk);
    },
  });
}

/**
 * Downloads a provider's file and stores it for the job. Checks the host, type, and size
 * (UPLOAD_RULES) first. Throws ProviderError with a message that is safe to show.
 */
export async function saveOutput(
  output: ProviderOutput,
  target: { projectId: string; jobId: string; kind: UploadKind },
  storage: StorageService,
  fetchFile: typeof fetch = fetch,
): Promise<FileRef> {
  if (!isAllowedOutputUrl(output.url)) throw new ProviderError(GENERATION_ERRORS.badOutput, 502);
  let res: Response;
  try {
    res = await fetchFile(output.url, { redirect: 'error' });
  } catch {
    throw new ProviderError(GENERATION_ERRORS.downloadFailed, 502);
  }
  if (!res.ok || !res.body) throw new ProviderError(GENERATION_ERRORS.badOutput, 502);

  const rule = UPLOAD_RULES[target.kind];
  const mimeType = (res.headers.get('content-type') ?? output.mimeType ?? '').split(';')[0].trim();
  const length = Number(res.headers.get('content-length') ?? 0);
  if (!(mimeType in rule.types) || length > rule.maxBytes) {
    await res.body.cancel();
    throw new ProviderError(GENERATION_ERRORS.badOutput, 502);
  }

  const key = makeFileKey(target.projectId, target.jobId, mimeType);
  try {
    const { size } = await storage.put(key, res.body.pipeThrough(limitBytes(rule.maxBytes)));
    return { key, mimeType, size, width: output.width, height: output.height };
  } catch (error) {
    // Another check of the same job stored it first.
    if ((error as NodeJS.ErrnoException).code === 'EEXIST') {
      const size = (await storage.size(key)) ?? 0;
      return { key, mimeType, size, width: output.width, height: output.height };
    }
    throw new ProviderError(GENERATION_ERRORS.badOutput, 502);
  }
}

/**
 * Stores a file a provider returned directly (Cloudflare) for the job, after the same type and
 * size checks as uploads. Throws ProviderError with a message that is safe to show.
 */
export async function storeGeneratedFile(
  file: GeneratedFile,
  target: { projectId: string; jobId: string; kind: UploadKind },
  storage: StorageService,
): Promise<FileRef> {
  const rule = UPLOAD_RULES[target.kind];
  if (!(file.mimeType in rule.types) || file.data.byteLength > rule.maxBytes) {
    throw new ProviderError(GENERATION_ERRORS.badOutput, 502);
  }
  const key = makeFileKey(target.projectId, target.jobId, file.mimeType);
  try {
    const { size } = await storage.put(key, new Blob([file.data as BlobPart]).stream());
    return { key, mimeType: file.mimeType, size, width: file.width, height: file.height };
  } catch {
    throw new ProviderError(GENERATION_ERRORS.badOutput, 502);
  }
}

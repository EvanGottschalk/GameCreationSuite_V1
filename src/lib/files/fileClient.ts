import {
  FILES_ROUTE,
  MEDIA_PROBE_TIMEOUT_MS,
  UPLOAD_ERRORS,
  UPLOAD_ROUTE,
} from '@config/assets_config';
import { apiJson } from '@/lib/data/apiClient';
import type { FileRef } from '@/lib/schemas/asset';

/** URL the browser loads a stored file from. */
export function fileUrl(key: string): string {
  return `${FILES_ROUTE}/${key}`;
}

/**
 * Uploads one file for a project: the server checks the type and size and signs a link, then the
 * browser sends the file straight to storage (R2, or the local disk in development). Throws an
 * Error whose message is safe to show.
 */
export async function uploadFile(projectId: string, file: File): Promise<FileRef> {
  const ticket = await apiJson<{ key: string; url: string; headers: Record<string, string> }>(
    UPLOAD_ROUTE,
    { method: 'POST', json: { projectId, mimeType: file.type, size: file.size } },
  );
  let res: Response;
  try {
    res = await fetch(ticket.url, { method: 'PUT', headers: ticket.headers, body: file });
  } catch {
    throw new Error(UPLOAD_ERRORS.network);
  }
  if (!res.ok) throw new Error(UPLOAD_ERRORS.writeFailed);
  return { key: ticket.key, mimeType: file.type, size: file.size };
}

/** Deletes a stored file. Failures are ignored: an orphaned file is harmless. */
export async function deleteFile(key: string): Promise<void> {
  await fetch(fileUrl(key), { method: 'DELETE' }).catch(() => undefined);
}

export interface MediaInfo {
  width?: number;
  height?: number;
  durationMs?: number;
}

/**
 * Reads an image's size or a video's size and length in the browser. Resolves to `{}` if the file
 * can't be decoded within MEDIA_PROBE_TIMEOUT_MS (the upload still goes ahead).
 */
export async function probeMedia(file: File): Promise<MediaInfo> {
  const url = URL.createObjectURL(file);
  try {
    return await probeMediaUrl(url, file.type);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Like probeMedia, for a file the browser can load from `url` (e.g. a stored file). */
export function probeMediaUrl(url: string, mimeType: string): Promise<MediaInfo> {
  return new Promise<MediaInfo>((resolve) => {
    const done = (info: MediaInfo) => {
      clearTimeout(timer);
      resolve(info);
    };
    const timer = setTimeout(() => done({}), MEDIA_PROBE_TIMEOUT_MS);
    if (mimeType.startsWith('image/')) {
      const img = new Image();
      img.onload = () => done({ width: img.naturalWidth, height: img.naturalHeight });
      img.onerror = () => done({});
      img.src = url;
    } else if (mimeType.startsWith('video/')) {
      const video = document.createElement('video');
      video.preload = 'metadata';
      video.muted = true;
      video.onloadedmetadata = () =>
        done({
          width: video.videoWidth || undefined,
          height: video.videoHeight || undefined,
          durationMs: Number.isFinite(video.duration)
            ? Math.round(video.duration * 1000)
            : undefined,
        });
      video.onerror = () => done({});
      video.src = url;
    } else {
      done({});
    }
  });
}

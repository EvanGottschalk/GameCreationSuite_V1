import { UPLOAD_ERRORS, UPLOAD_FIELDS, UPLOAD_RULES } from '@config/assets_config';
import { isSafeId, makeFileKey, uploadKindFor } from '@/lib/files/fileKeys';
import type { StorageService } from './storage/StorageService';

export interface UploadResult {
  key: string;
  mimeType: string;
  size: number;
}

export type UploadResponse =
  { status: 201; body: UploadResult } | { status: 400 | 413 | 415 | 500; body: { error: string } };

const MB = 1024 * 1024;

/**
 * Checks and stores one uploaded file. Pure apart from `storage`, so it's unit-tested without a
 * server. Used by POST /api/uploads.
 */
export async function handleUpload(
  form: FormData,
  storage: StorageService,
  newId: () => string = () => crypto.randomUUID(),
): Promise<UploadResponse> {
  const file = form.get(UPLOAD_FIELDS.file);
  const projectId = form.get(UPLOAD_FIELDS.projectId);
  if (!(file instanceof File) || file.size === 0) {
    return { status: 400, body: { error: UPLOAD_ERRORS.noFile } };
  }
  if (typeof projectId !== 'string' || !isSafeId(projectId)) {
    return { status: 400, body: { error: UPLOAD_ERRORS.badProject } };
  }
  const kind = uploadKindFor(file.type);
  if (!kind) return { status: 415, body: { error: UPLOAD_ERRORS.badType(file.type) } };
  const { maxBytes } = UPLOAD_RULES[kind];
  if (file.size > maxBytes) {
    return { status: 413, body: { error: UPLOAD_ERRORS.tooLarge(Math.round(maxBytes / MB)) } };
  }

  const key = makeFileKey(projectId, newId(), file.type);
  try {
    const { size } = await storage.put(key, file.stream());
    return { status: 201, body: { key, mimeType: file.type, size } };
  } catch {
    return { status: 500, body: { error: UPLOAD_ERRORS.writeFailed } };
  }
}

import { z } from 'zod';
import { UPLOAD_ERRORS, UPLOAD_RULES } from '@config/assets_config';
import { isSafeId, makeFileKey, uploadKindFor } from '@/lib/files/fileKeys';
import type { SignedUpload, StorageService } from './storage/StorageService';

/** What the browser asks for before uploading: the file's project, type, and exact size. */
export const uploadRequestSchema = z.object({
  projectId: z.string(),
  mimeType: z.string(),
  size: z.number().int(),
});

export interface UploadTicket extends SignedUpload {
  key: string;
}

export type UploadTicketResponse =
  | { status: 201; body: UploadTicket }
  | { status: 400 | 413 | 415 | 500; body: { error: string } };

const MB = 1024 * 1024;

/**
 * Checks an upload request and returns a signed link for it (POST /api/uploads). The file then
 * goes straight from the browser to storage, so the app server never holds it, and the signature
 * fixes its type and size. Pure apart from `storage`, so it's unit-tested without a server.
 */
export async function handleUploadRequest(
  raw: unknown,
  storage: StorageService,
  newId: () => string = () => crypto.randomUUID(),
): Promise<UploadTicketResponse> {
  const parsed = uploadRequestSchema.safeParse(raw);
  if (!parsed.success || parsed.data.size <= 0) {
    return { status: 400, body: { error: UPLOAD_ERRORS.noFile } };
  }
  const { projectId, mimeType, size } = parsed.data;
  if (!isSafeId(projectId)) return { status: 400, body: { error: UPLOAD_ERRORS.badProject } };
  const kind = uploadKindFor(mimeType);
  if (!kind) return { status: 415, body: { error: UPLOAD_ERRORS.badType(mimeType) } };
  const { maxBytes } = UPLOAD_RULES[kind];
  if (size > maxBytes) {
    return { status: 413, body: { error: UPLOAD_ERRORS.tooLarge(Math.round(maxBytes / MB)) } };
  }
  const key = makeFileKey(projectId, newId(), mimeType);
  try {
    return { status: 201, body: { key, ...(await storage.signUpload(key, mimeType, size)) } };
  } catch {
    return { status: 500, body: { error: UPLOAD_ERRORS.writeFailed } };
  }
}

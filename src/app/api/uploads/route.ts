import { NextResponse } from 'next/server';
import { UPLOAD_ERRORS } from '@config/assets_config';
import { getStorageService } from '@/lib/server/storage';
import { handleUpload } from '@/lib/server/uploads';

/**
 * POST /api/uploads (multipart: `file`, `projectId`) → `{ key, mimeType, size }`.
 * Checks the type and size (UPLOAD_RULES) and writes the file to the StorageService.
 * The whole body is read into memory, which is fine for local development. Phase 9 replaces this
 * with signed direct uploads to R2 (Vercel caps request bodies at about 4.5 MB).
 */
export async function POST(request: Request) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: UPLOAD_ERRORS.noFile }, { status: 400 });
  }
  const result = await handleUpload(form, getStorageService());
  return NextResponse.json(result.body, { status: result.status });
}

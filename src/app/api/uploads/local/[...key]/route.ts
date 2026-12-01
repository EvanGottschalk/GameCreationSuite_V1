import { NextResponse } from 'next/server';
import { UPLOAD_ERRORS } from '@config/assets_config';
import { UPLOAD_TOKEN_PARAM } from '@config/data_config';
import { isValidFileKey, mimeTypeForKey } from '@/lib/files/fileKeys';
import { getStorageService, usesR2 } from '@/lib/server/storage';
import { checkUploadToken } from '@/lib/server/storage/uploadToken';

export const dynamic = 'force-dynamic';

const fail = (status: number, error: string) => NextResponse.json({ error }, { status });

/** Passes `body` through, failing once more than `limit` bytes have gone by. */
function capped(body: ReadableStream<Uint8Array>, limit: number): ReadableStream<Uint8Array> {
  let seen = 0;
  return body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        seen += chunk.length;
        if (seen > limit) controller.error(new Error('too large'));
        else controller.enqueue(chunk);
      },
    }),
  );
}

/**
 * PUT /api/uploads/local/<key>?token=… → 204. The local-disk stand-in for an R2 signed upload
 * (development and tests): the token from POST /api/uploads fixes the key, type, and size.
 */
export async function PUT(request: Request, context: { params: Promise<{ key: string[] }> }) {
  if (usesR2()) return fail(404, UPLOAD_ERRORS.writeFailed);
  const key = (await context.params).key.join('/');
  const type = mimeTypeForKey(key);
  const token = new URL(request.url).searchParams.get(UPLOAD_TOKEN_PARAM) ?? '';
  if (!isValidFileKey(key) || !type || request.headers.get('content-type') !== type) {
    return fail(400, UPLOAD_ERRORS.noFile);
  }
  const size = checkUploadToken(token, key, type);
  if (size === null || !request.body) return fail(403, UPLOAD_ERRORS.writeFailed);

  const storage = getStorageService();
  try {
    const written = await storage.put(key, capped(request.body, size));
    if (written.size !== size) {
      await storage.remove(key);
      return fail(400, UPLOAD_ERRORS.writeFailed);
    }
  } catch {
    return fail(400, UPLOAD_ERRORS.writeFailed);
  }
  return new NextResponse(null, { status: 204 });
}

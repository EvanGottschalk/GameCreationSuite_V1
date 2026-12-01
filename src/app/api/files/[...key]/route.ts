import { NextResponse } from 'next/server';
import { FILE_CACHE_CONTROL, FILE_RESPONSE_HEADERS } from '@config/assets_config';
import { DATA_ERRORS, DOWNLOAD_REDIRECT_CACHE_CONTROL } from '@config/data_config';
import { isValidFileKey, mimeTypeForKey } from '@/lib/files/fileKeys';
import { handle } from '@/lib/server/data/http';
import { parseRange } from '@/lib/server/range';
import { getStorageService } from '@/lib/server/storage';

type Context = { params: Promise<{ key: string[] }> };

async function keyFrom(context: Context): Promise<string | null> {
  const key = (await context.params).key.join('/');
  return isValidFileKey(key) ? key : null;
}

/**
 * GET /api/files/<key>: on R2, a redirect to a short-lived signed link (the browser downloads from
 * R2 directly, ranges included). On the local disk, streams the file, with single byte ranges so
 * videos can seek.
 */
export async function GET(request: Request, context: Context) {
  const key = await keyFrom(context);
  if (!key) return new Response(null, { status: 404 });
  const storage = getStorageService();
  const signed = await storage.signDownload(key);
  if (signed) {
    return new Response(null, {
      status: 302,
      headers: { Location: signed, 'Cache-Control': DOWNLOAD_REDIRECT_CACHE_CONTROL },
    });
  }
  const size = await storage.size(key);
  if (size === null) return new Response(null, { status: 404 });

  const headers: Record<string, string> = {
    ...FILE_RESPONSE_HEADERS,
    'Content-Type': mimeTypeForKey(key)!,
    'Cache-Control': FILE_CACHE_CONTROL,
    'Accept-Ranges': 'bytes',
  };
  const range = parseRange(request.headers.get('range'), size);
  if (range === 'unsatisfiable') {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  }
  const file = await storage.get(key, range);
  if (!file) return new Response(null, { status: 404 });
  if (range) {
    headers['Content-Range'] = `bytes ${range.start}-${range.end}/${size}`;
    headers['Content-Length'] = String(range.end - range.start + 1);
    return new Response(file.body, { status: 206, headers });
  }
  headers['Content-Length'] = String(size);
  return new Response(file.body, { status: 200, headers });
}

/**
 * DELETE /api/files/<key>: removes a stored file (no error if it's already gone). Refused with 409
 * while any asset still uses it.
 */
export async function DELETE(request: Request, context: Context) {
  const key = await keyFrom(context);
  if (!key) return new Response(null, { status: 404 });
  return handle(request, async ({ assets, storage }) => {
    if (await assets.isFileUsed(key)) {
      return NextResponse.json({ error: DATA_ERRORS.fileInUse }, { status: 409 });
    }
    await storage.remove(key);
    return new Response(null, { status: 204 });
  });
}

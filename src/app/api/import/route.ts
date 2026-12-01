import { NextResponse } from 'next/server';
import { handle, readJson } from '@/lib/server/data/http';
import { importLocalData } from '@/lib/server/data/importLocal';
import { getDiskStorageService, usesR2 } from '@/lib/server/storage';

export const dynamic = 'force-dynamic';

/**
 * POST /api/import { projects, assets, documents } → { projects, assets, filesMissing }.
 * Moves a browser's localStorage data (Phases 3–8) into an empty database; files on the local disk
 * are copied to R2 when R2 is set up. 409 once the database has projects.
 */
export function POST(request: Request) {
  return handle(request, async ({ db, ownerId, documents, storage }) => {
    const result = await importLocalData(await readJson(request), {
      db,
      ownerId,
      documents,
      storage,
      oldStorage: usesR2() ? getDiskStorageService() : null,
    });
    return NextResponse.json(result.body, { status: result.status });
  });
}

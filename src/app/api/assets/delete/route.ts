import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ASSET_LIMITS } from '@config/assets_config';
import { badRequest, handle, readJson } from '@/lib/server/data/http';

export const dynamic = 'force-dynamic';

const bodySchema = z.object({ ids: z.array(z.string().min(1)).max(ASSET_LIMITS.createManyMax) });

/**
 * POST /api/assets/delete { ids } → 204. Deletes the records and the files no other asset uses,
 * in this one request, so a delete that starts as the page closes (Undo window, Phase 10) still
 * finishes. The browser also asks to delete those files (DELETE /api/files/<key>); by then they
 * are gone, which is fine.
 */
export function POST(request: Request) {
  return handle(request, async ({ assets, storage }) => {
    const body = bodySchema.safeParse(await readJson(request));
    if (!body.success) return badRequest();
    const keys = await assets.assetFileKeys(body.data.ids);
    await assets.remove(body.data.ids);
    for (const key of keys) {
      if (!(await assets.isFileUsed(key))) await storage.remove(key);
    }
    return new NextResponse(null, { status: 204 });
  });
}

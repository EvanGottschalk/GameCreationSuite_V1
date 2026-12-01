import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ASSET_LIMITS } from '@config/assets_config';
import { badRequest, handle, readJson } from '@/lib/server/data/http';

export const dynamic = 'force-dynamic';

const bodySchema = z.object({ ids: z.array(z.string().min(1)).max(ASSET_LIMITS.createManyMax) });

/**
 * POST /api/assets/delete { ids } → 204. Deletes the records only; the browser then deletes the
 * files no other asset uses (DELETE /api/files/<key>, which refuses files still in use).
 */
export function POST(request: Request) {
  return handle(request, async ({ assets }) => {
    const body = bodySchema.safeParse(await readJson(request));
    if (!body.success) return badRequest();
    await assets.remove(body.data.ids);
    return new NextResponse(null, { status: 204 });
  });
}

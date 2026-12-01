import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ASSET_LIMITS } from '@config/assets_config';
import { badRequest, handle, readJson } from '@/lib/server/data/http';
import { newAssetSchema } from '@/lib/schemas/asset';

export const dynamic = 'force-dynamic';

// One asset, or several at once (duplicating a project copies all of its assets).
const bodySchema = z.union([
  newAssetSchema,
  z.object({ assets: z.array(newAssetSchema).max(ASSET_LIMITS.createManyMax) }),
]);

/** GET /api/assets → { assets, skipped } (every asset in every project). */
export function GET(request: Request) {
  return handle(request, async ({ assets }) => NextResponse.json(await assets.list()));
}

/** POST /api/assets (NewAsset → Asset, or { assets: NewAsset[] } → { assets: Asset[] }) → 201. */
export function POST(request: Request) {
  return handle(request, async ({ assets }) => {
    const body = bodySchema.safeParse(await readJson(request));
    if (!body.success) return badRequest();
    if ('assets' in body.data) {
      const created = await assets.createMany(body.data.assets);
      return NextResponse.json({ assets: created }, { status: 201 });
    }
    return NextResponse.json(await assets.create(body.data), { status: 201 });
  });
}

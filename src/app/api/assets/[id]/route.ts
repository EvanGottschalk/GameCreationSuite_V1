import { NextResponse } from 'next/server';
import { badRequest, handle, readJson } from '@/lib/server/data/http';
import { assetPatchSchema } from '@/lib/schemas/asset';

export const dynamic = 'force-dynamic';

/** PATCH /api/assets/<id> (AssetPatch) → the saved Asset. */
export function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(request, async ({ assets }) => {
    const patch = assetPatchSchema.safeParse(await readJson(request));
    if (!patch.success) return badRequest();
    return NextResponse.json(await assets.update((await context.params).id, patch.data));
  });
}

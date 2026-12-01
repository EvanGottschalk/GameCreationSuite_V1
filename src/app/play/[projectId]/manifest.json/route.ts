import { NextResponse } from 'next/server';
import { MANIFEST_RESPONSE_HEADERS } from '@config/game_config';
import { handle } from '@/lib/server/data/http';
import { handleGetManifest } from '@/lib/server/play/handlers';
import { createDbManifestStore } from '@/lib/server/play/manifestStore';

export const dynamic = 'force-dynamic';

/** GET /play/<projectId>/manifest.json → the game's asset manifest (404 until it's built). */
export function GET(request: Request, { params }: { params: Promise<{ projectId: string }> }) {
  return handle(request, async ({ db, ownerId }) => {
    const { projectId } = await params;
    const result = await handleGetManifest(projectId, createDbManifestStore(db, ownerId));
    return NextResponse.json(result.body, {
      status: result.status,
      headers: MANIFEST_RESPONSE_HEADERS,
    });
  });
}

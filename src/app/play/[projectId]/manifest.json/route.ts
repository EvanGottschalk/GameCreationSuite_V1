import { NextResponse } from 'next/server';
import { MANIFEST_RESPONSE_HEADERS } from '@config/game_config';
import { handleGetManifest } from '@/lib/server/play/handlers';
import { getManifestStore } from '@/lib/server/play/manifestStore';

export const dynamic = 'force-dynamic';

/** GET /play/<projectId>/manifest.json → the game's asset manifest (404 until it's built). */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ projectId: string }> },
) {
  const { projectId } = await params;
  const result = await handleGetManifest(projectId, getManifestStore());
  return NextResponse.json(result.body, {
    status: result.status,
    headers: MANIFEST_RESPONSE_HEADERS,
  });
}

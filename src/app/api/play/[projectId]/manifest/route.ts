import { NextResponse } from 'next/server';
import { MANIFEST_RESPONSE_HEADERS, PLAY_ERRORS } from '@config/game_config';
import { handle } from '@/lib/server/data/http';
import { handlePutManifest } from '@/lib/server/play/handlers';
import { createDbManifestStore } from '@/lib/server/play/manifestStore';

export const dynamic = 'force-dynamic';

/**
 * PUT /api/play/<projectId>/manifest (JSON, see gameManifestSchema) → 204.
 * The Workspace writes the project's game manifest whenever its assets or profiles change.
 */
export function PUT(request: Request, { params }: { params: Promise<{ projectId: string }> }) {
  return handle(request, async ({ db, ownerId }) => {
    const { projectId } = await params;
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: PLAY_ERRORS.badRequest }, { status: 400 });
    }
    const result = await handlePutManifest(projectId, body, createDbManifestStore(db, ownerId));
    if (result.status === 204) return new NextResponse(null, { status: 204 });
    return NextResponse.json(result.body, {
      status: result.status,
      headers: MANIFEST_RESPONSE_HEADERS,
    });
  });
}

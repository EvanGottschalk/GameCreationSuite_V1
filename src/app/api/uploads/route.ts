import { NextResponse } from 'next/server';
import { UPLOAD_ERRORS } from '@config/assets_config';
import { handle, readJson } from '@/lib/server/data/http';
import { handleUploadRequest } from '@/lib/server/uploads';

export const dynamic = 'force-dynamic';

/**
 * POST /api/uploads { projectId, mimeType, size } → 201 { key, url, headers }.
 * The browser then PUTs the file to `url` (R2, or the local upload route in development) and
 * creates the asset with `key`; POST /api/assets checks that the file arrived.
 */
export function POST(request: Request) {
  return handle(request, async ({ projects, usage, storage }) => {
    const body = (await readJson(request)) as { projectId?: unknown } | null;
    const projectId = typeof body?.projectId === 'string' ? body.projectId : '';
    if (!(await projects.get(projectId))) {
      return NextResponse.json({ error: UPLOAD_ERRORS.badProject }, { status: 400 });
    }
    const claim = await usage.claim('upload');
    if (!claim.ok) return NextResponse.json({ error: claim.error }, { status: 429 });
    const result = await handleUploadRequest(body, storage);
    return NextResponse.json(result.body, { status: result.status });
  });
}

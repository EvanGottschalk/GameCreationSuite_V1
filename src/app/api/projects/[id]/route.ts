import { NextResponse } from 'next/server';
import { DATA_ERRORS } from '@config/data_config';
import { badRequest, handle, readJson } from '@/lib/server/data/http';
import { projectPatchSchema } from '@/lib/schemas/project';

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

/** GET /api/projects/<id> → Project (404 if it doesn't exist). */
export function GET(request: Request, context: Context) {
  return handle(request, async ({ projects }) => {
    const project = await projects.get((await context.params).id);
    if (!project) return NextResponse.json({ error: DATA_ERRORS.notFound }, { status: 404 });
    return NextResponse.json(project);
  });
}

/** PATCH /api/projects/<id> (ProjectPatch) → the saved Project. */
export function PATCH(request: Request, context: Context) {
  return handle(request, async ({ projects }) => {
    const patch = projectPatchSchema.safeParse(await readJson(request));
    if (!patch.success) return badRequest();
    return NextResponse.json(await projects.update((await context.params).id, patch.data));
  });
}

/**
 * DELETE /api/projects/<id> → 204. Its assets and game manifest go with it, and so do its files
 * that no other asset uses. All in this one request, so a delete that starts as the page closes
 * (Undo window, Phase 10) still finishes.
 */
export function DELETE(request: Request, context: Context) {
  return handle(request, async ({ projects, assets, storage }) => {
    const id = (await context.params).id;
    const keys = await assets.projectFileKeys(id);
    await projects.remove(id);
    for (const key of keys) {
      if (!(await assets.isFileUsed(key))) await storage.remove(key);
    }
    return new NextResponse(null, { status: 204 });
  });
}

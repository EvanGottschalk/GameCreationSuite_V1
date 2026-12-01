import { NextResponse } from 'next/server';
import { z } from 'zod';
import { badRequest, handle, readJson } from '@/lib/server/data/http';
import { projectSchema } from '@/lib/schemas/project';

export const dynamic = 'force-dynamic';

const bodySchema = z.object({ name: projectSchema.shape.name });

/** POST /api/projects/<id>/duplicate { name } → 201 the copy (settings included, no assets). */
export function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  return handle(request, async ({ projects }) => {
    const body = bodySchema.safeParse(await readJson(request));
    if (!body.success) return badRequest();
    const copy = await projects.duplicate((await context.params).id, body.data.name);
    return NextResponse.json(copy, { status: 201 });
  });
}

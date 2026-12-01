import { NextResponse } from 'next/server';
import { badRequest, handle, readJson } from '@/lib/server/data/http';
import { newProjectSchema } from '@/lib/schemas/project';

export const dynamic = 'force-dynamic';

/** GET /api/projects → { projects, skipped } (every project, archived ones included). */
export function GET(request: Request) {
  return handle(request, async ({ projects }) => NextResponse.json(await projects.list()));
}

/** POST /api/projects (NewProject) → 201 Project. */
export function POST(request: Request) {
  return handle(request, async ({ projects }) => {
    const input = newProjectSchema.safeParse(await readJson(request));
    if (!input.success) return badRequest();
    return NextResponse.json(await projects.create(input.data), { status: 201 });
  });
}

import { NextResponse } from 'next/server';
import { DATA_ERRORS } from '@config/data_config';
import { documentTooLarge, isSyncedDocument } from '@/lib/server/data/documents';
import { badRequest, handle } from '@/lib/server/data/http';

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ name: string }> };

async function nameFrom(context: Context) {
  const { name } = await context.params;
  return isSyncedDocument(name) ? name : null;
}

const unknown = () => NextResponse.json({ error: DATA_ERRORS.unknownDocument }, { status: 404 });

/** GET /api/state/<name> → { data } (null when nothing is saved yet). */
export function GET(request: Request, context: Context) {
  return handle(request, async ({ documents }) => {
    const name = await nameFrom(context);
    if (!name) return unknown();
    return NextResponse.json({ data: await documents.get(name) });
  });
}

/**
 * PUT /api/state/<name> { data } → 204. `data` is the store's persisted JSON; each store validates
 * its own shape when it loads, so the server only checks the name and size.
 */
export function PUT(request: Request, context: Context) {
  return handle(request, async ({ documents }) => {
    const name = await nameFrom(context);
    if (!name) return unknown();
    const text = await request.text();
    if (documentTooLarge(text)) {
      return NextResponse.json({ error: DATA_ERRORS.tooLarge }, { status: 413 });
    }
    let body: { data?: unknown };
    try {
      body = JSON.parse(text) as { data?: unknown };
    } catch {
      return badRequest();
    }
    if (!body || typeof body !== 'object' || body.data === undefined) return badRequest();
    await documents.put(name, body.data);
    return new NextResponse(null, { status: 204 });
  });
}

/** DELETE /api/state/<name> → 204 (Settings → Storage resets). */
export function DELETE(request: Request, context: Context) {
  return handle(request, async ({ documents }) => {
    const name = await nameFrom(context);
    if (!name) return unknown();
    await documents.remove(name);
    return new NextResponse(null, { status: 204 });
  });
}

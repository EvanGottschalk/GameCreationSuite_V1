import { NextResponse } from 'next/server';
import { USAGE_LIMITS } from '@config/data_config';
import { handle } from '@/lib/server/data/http';
import { usesR2 } from '@/lib/server/storage';

export const dynamic = 'force-dynamic';

/**
 * GET /api/storage → { fileStorage, documentBytes, usage, limits } for Settings → Storage:
 * where files are kept, the size of the saved UI state, and requests in the last 24 hours.
 */
export function GET(request: Request) {
  return handle(request, async ({ documents, usage }) => {
    const [sizes, today] = await Promise.all([documents.sizes(), usage.today()]);
    return NextResponse.json({
      fileStorage: usesR2() ? 'r2' : 'disk',
      documentBytes: Object.values(sizes).reduce((sum, n) => sum + n, 0),
      usage: today,
      limits: USAGE_LIMITS,
    });
  });
}

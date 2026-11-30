import { NextResponse } from 'next/server';
import { GENERATION_ERRORS, JOB_RESPONSE_HEADERS } from '@config/generation_config';
import { getTextProvider } from '@/lib/server/copy';
import { handleCopy } from '@/lib/server/copy/handlers';
import { getStorageService } from '@/lib/server/storage';

export const dynamic = 'force-dynamic';

/**
 * POST /api/copy (JSON, see copyRequestSchema) → 200 `{ text, ad?, prompt, imagesSent }`.
 * Writes ad copy (or the Ad Composer's text) with Claude. Answers when Claude finishes.
 * Phase 9 adds rate limits and cost caps here.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: GENERATION_ERRORS.badRequest }, { status: 400 });
  }
  const result = await handleCopy(body, {
    textProvider: () => getTextProvider(),
    storage: getStorageService(),
  });
  return NextResponse.json(result.body, { status: result.status, headers: JOB_RESPONSE_HEADERS });
}

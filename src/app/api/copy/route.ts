import { NextResponse } from 'next/server';
import { GENERATION_ERRORS, JOB_RESPONSE_HEADERS } from '@config/generation_config';
import { getTextProvider } from '@/lib/server/copy';
import { handleCopy } from '@/lib/server/copy/handlers';
import { handle } from '@/lib/server/data/http';

export const dynamic = 'force-dynamic';

/**
 * POST /api/copy (JSON, see copyRequestSchema) → 200 `{ text, ad?, prompt, imagesSent }`.
 * Writes ad copy (or the Ad Composer's text) with Claude. Answers when Claude finishes.
 * Requests over the rate limit or daily cap (USAGE_LIMITS.copy) get 429 and reach no provider.
 */
export function POST(request: Request) {
  return handle(request, async ({ storage, usage }) => {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: GENERATION_ERRORS.badRequest }, { status: 400 });
    }
    const result = await handleCopy(body, {
      textProvider: () => getTextProvider(),
      storage,
      claim: async (modelId) => {
        const verdict = await usage.claim('copy', { provider: 'anthropic', modelId });
        return verdict.ok ? null : verdict.error;
      },
    });
    return NextResponse.json(result.body, {
      status: result.status,
      headers: JOB_RESPONSE_HEADERS,
    });
  });
}

import { NextResponse } from 'next/server';
import { GENERATION_ERRORS, JOB_RESPONSE_HEADERS } from '@config/generation_config';
import { handle } from '@/lib/server/data/http';
import { getGenerationProvider } from '@/lib/server/generation';
import { handleGenerate } from '@/lib/server/generation/handlers';

export const dynamic = 'force-dynamic';

/**
 * POST /api/generate (JSON, see generateRequestSchema) → 202 `{ jobId, endpointId, prompt, … }`.
 * Builds the prompt on the server and sends the job to the model's provider: fal.ai queues it;
 * Cloudflare Workers AI answers at once, and the image is stored before this responds.
 * Requests over the rate limit or daily cap (USAGE_LIMITS.generate) get 429 and reach no provider.
 */
export function POST(request: Request) {
  return handle(request, async ({ storage, usage }) => {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: GENERATION_ERRORS.badRequest }, { status: 400 });
    }
    const result = await handleGenerate(body, {
      providerFor: (id) => getGenerationProvider(id),
      storage,
      claim: async (provider, modelId) => {
        const verdict = await usage.claim('generate', { provider, modelId });
        return verdict.ok ? null : verdict.error;
      },
    });
    return NextResponse.json(result.body, {
      status: result.status,
      headers: JOB_RESPONSE_HEADERS,
    });
  });
}

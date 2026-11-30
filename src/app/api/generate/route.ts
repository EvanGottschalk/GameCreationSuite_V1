import { NextResponse } from 'next/server';
import { GENERATION_ERRORS, JOB_RESPONSE_HEADERS } from '@config/generation_config';
import { getGenerationProvider } from '@/lib/server/generation';
import { handleGenerate } from '@/lib/server/generation/handlers';
import { getStorageService } from '@/lib/server/storage';

export const dynamic = 'force-dynamic';

/**
 * POST /api/generate (JSON, see generateRequestSchema) → 202 `{ jobId, endpointId, prompt, … }`.
 * Builds the prompt on the server and sends the job to the model's provider: fal.ai queues it;
 * Cloudflare Workers AI answers at once, and the image is stored before this responds.
 * Phase 9 adds rate limits and cost caps here.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: GENERATION_ERRORS.badRequest }, { status: 400 });
  }
  const result = await handleGenerate(body, {
    providerFor: (id) => getGenerationProvider(id),
    storage: getStorageService(),
  });
  return NextResponse.json(result.body, { status: result.status, headers: JOB_RESPONSE_HEADERS });
}

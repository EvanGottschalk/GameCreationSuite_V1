import { NextResponse } from 'next/server';
import { GENERATION_ERRORS, JOB_RESPONSE_HEADERS } from '@config/generation_config';
import { getGenerationProvider } from '@/lib/server/generation';
import { handleGenerate } from '@/lib/server/generation/handlers';
import { getStorageService } from '@/lib/server/storage';

export const dynamic = 'force-dynamic';

/**
 * POST /api/generate (JSON, see generateRequestSchema) → 202 `{ jobId, endpointId, prompt, … }`.
 * Builds the prompt on the server, uploads the ticked images to fal.ai, and queues the job.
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
    provider: getGenerationProvider(),
    storage: getStorageService(),
  });
  return NextResponse.json(result.body, { status: result.status, headers: JOB_RESPONSE_HEADERS });
}

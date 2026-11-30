import { NextResponse } from 'next/server';
import { JOB_QUERY, JOB_RESPONSE_HEADERS } from '@config/generation_config';
import { getGenerationProvider } from '@/lib/server/generation';
import { handleJobStatus } from '@/lib/server/generation/handlers';
import { getStorageService } from '@/lib/server/storage';

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ jobId: string }> };

/**
 * GET /api/generate/<jobId>?model=…&endpoint=…&project=…&type=… → the job's status. When it has
 * finished, the file is copied into storage and returned as `{ status: 'succeeded', file }`.
 */
export async function GET(request: Request, context: Context) {
  const { jobId } = await context.params;
  const params = new URL(request.url).searchParams;
  const result = await handleJobStatus(
    {
      jobId,
      modelId: params.get(JOB_QUERY.model),
      endpointId: params.get(JOB_QUERY.endpoint),
      projectId: params.get(JOB_QUERY.project),
      outputType: params.get(JOB_QUERY.type),
    },
    { providerFor: (id) => getGenerationProvider(id), storage: getStorageService() },
  );
  return NextResponse.json(result.body, { status: result.status, headers: JOB_RESPONSE_HEADERS });
}

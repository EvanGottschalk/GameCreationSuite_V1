import { NextResponse } from 'next/server';
import { PROVIDER_STATUS_HEADERS } from '@config/providers_config';
import { providerKeyStatus } from '@/lib/server/providerStatus';

// Read the environment on every request, so a key added to .env shows up after a restart
// without a rebuild.
export const dynamic = 'force-dynamic';

/** GET /api/providers/status → which provider keys are set. Never returns the keys. */
export function GET() {
  return NextResponse.json(providerKeyStatus(process.env), { headers: PROVIDER_STATUS_HEADERS });
}

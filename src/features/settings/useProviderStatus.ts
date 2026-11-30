'use client';

import { useCallback, useEffect, useState } from 'react';
import { PROVIDER_STATUS_ROUTE } from '@config/providers_config';
import type { ProviderStatusResponse } from '@/lib/server/providerStatus';

export type ProviderStatusState =
  { kind: 'checking' } | { kind: 'error' } | { kind: 'ready'; data: ProviderStatusResponse };

/** Which provider keys the server has. Used by Settings → AI providers and the Generation panel. */
export function useProviderStatus() {
  const [status, setStatus] = useState<ProviderStatusState>({ kind: 'checking' });

  const check = useCallback(async () => {
    setStatus({ kind: 'checking' });
    try {
      const res = await fetch(PROVIDER_STATUS_ROUTE);
      if (!res.ok) throw new Error(res.statusText);
      setStatus({ kind: 'ready', data: (await res.json()) as ProviderStatusResponse });
    } catch {
      setStatus({ kind: 'error' });
    }
  }, []);

  useEffect(() => {
    // Fetch-on-mount: the state updates happen after the request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void check();
  }, [check]);

  return { status, check };
}

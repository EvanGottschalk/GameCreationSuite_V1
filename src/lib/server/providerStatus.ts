import { PROVIDERS, type ProviderId } from '@config/providers_config';

// Used by the status route (src/app/api/providers/status/route.ts). The types are shared with the
// Settings page, which reads the response. Pure, so it's unit-tested with a fake env.

export interface ProviderStatus {
  /** True if the provider's key is set on the server. The key itself is never returned. */
  keyConfigured: boolean;
}

export type ProviderStatusResponse = { providers: Partial<Record<ProviderId, ProviderStatus>> };

/** Which available providers have a non-empty key in `env`. Unavailable providers are left out. */
export function providerKeyStatus(env: Record<string, string | undefined>): ProviderStatusResponse {
  const providers: ProviderStatusResponse['providers'] = {};
  for (const p of PROVIDERS) {
    if (p.available) providers[p.id] = { keyConfigured: !!env[p.envKey]?.trim() };
  }
  return { providers };
}

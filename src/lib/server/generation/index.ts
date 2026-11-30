import { providerEnvKeys, type ProviderId } from '@config/providers_config';
import { providerConfigured } from '../providerStatus';
import { createCloudflareProvider } from './cloudflareProvider';
import { createFalProvider } from './falProvider';
import type { GenerationProvider } from './GenerationProvider';

const cache = new Map<ProviderId, { keys: string; provider: GenerationProvider }>();

/**
 * The adapter for a provider, or null when its keys aren't all set in `env`. The environment is
 * read on every call, so .env changes apply after a restart without a rebuild.
 */
export function getGenerationProvider(
  id: ProviderId,
  env: Record<string, string | undefined> = process.env,
): GenerationProvider | null {
  const envKeys = providerEnvKeys(id);
  if (!providerConfigured(envKeys, env)) return null;
  const values = envKeys.map((k) => env[k]!.trim());
  const keys = values.join('\n');
  const cached = cache.get(id);
  if (cached?.keys === keys) return cached.provider;

  let provider: GenerationProvider;
  if (id === 'fal') provider = createFalProvider(values[0]);
  else if (id === 'cloudflare') provider = createCloudflareProvider(values[0], values[1]);
  else return null;
  cache.set(id, { keys, provider });
  return provider;
}

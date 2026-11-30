import { PROVIDERS } from '@config/providers_config';
import { createFalProvider } from './falProvider';
import type { GenerationProvider } from './GenerationProvider';

let cached: { key: string; provider: GenerationProvider } | null = null;

/** The fal.ai provider, or null when FAL_KEY isn't set. Read on every call, so .env changes apply. */
export function getGenerationProvider(
  env: Record<string, string | undefined> = process.env,
): GenerationProvider | null {
  const envKey = PROVIDERS.find((p) => p.id === 'fal')!.envKey;
  const key = env[envKey]?.trim();
  if (!key) return null;
  if (cached?.key !== key) cached = { key, provider: createFalProvider(key) };
  return cached.provider;
}

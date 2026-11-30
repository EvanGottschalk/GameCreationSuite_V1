import { providerEnvKeys } from '@config/providers_config';
import { providerConfigured } from '../providerStatus';
import { createAnthropicProvider } from './anthropicProvider';
import type { TextProvider } from './TextProvider';

let cached: { key: string; provider: TextProvider } | null = null;

/**
 * Claude's adapter, or null when ANTHROPIC_API_KEY isn't set in `env`. The environment is read on
 * every call, so .env changes apply after a restart without a rebuild.
 */
export function getTextProvider(
  env: Record<string, string | undefined> = process.env,
): TextProvider | null {
  const [envKey] = providerEnvKeys('anthropic');
  if (!providerConfigured([envKey], env)) return null;
  const key = env[envKey]!.trim();
  if (cached?.key !== key) cached = { key, provider: createAnthropicProvider(key) };
  return cached.provider;
}

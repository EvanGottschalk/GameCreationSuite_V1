import { z } from 'zod';
import { OUTPUT_TYPE_IDS } from '@config/generation_config';

/**
 * App-wide settings stored by src/stores/appSettingsStore.ts (localStorage until Phase 9, then
 * `/api/settings`). Appearance and layouts are stored elsewhere; see config/app_settings_config.ts.
 */
export const appSettingsSchema = z.object({
  /** Output type → model id. Missing types use DEFAULT_MODELS (config/providers_config.ts). */
  defaultModels: z.partialRecord(z.enum(OUTPUT_TYPE_IDS), z.string().min(1)),
});
export type AppSettings = z.infer<typeof appSettingsSchema>;

export const defaultAppSettings = (): AppSettings => ({ defaultModels: {} });

/** Parses stored settings. Anything unreadable falls back to the defaults instead of throwing. */
export function parseAppSettings(value: unknown): AppSettings {
  const parsed = appSettingsSchema.safeParse(value);
  return parsed.success ? parsed.data : defaultAppSettings();
}

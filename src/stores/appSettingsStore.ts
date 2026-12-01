import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { serverJsonStorage } from '@/lib/data/serverStorage';
import {
  APP_SETTINGS_STORAGE_KEY,
  APP_SETTINGS_STORAGE_VERSION,
} from '@config/app_settings_config';
import type { OutputTypeId } from '@config/generation_config';
import { defaultAppSettings, parseAppSettings, type AppSettings } from '@/lib/schemas/appSettings';

interface AppSettingsState extends AppSettings {
  /** True once persisted state has loaded. Not persisted. */
  hydrated: boolean;
  setDefaultModel: (outputType: OutputTypeId, modelId: string) => void;
  resetDefaultModels: () => void;
  /** Restores every setting in this store to its default. */
  reset: () => void;
}

/**
 * App-wide settings (Settings → AI providers for now), persisted to localStorage and validated
 * with zod on load. Moves to `/api/settings` in Phase 9. `skipHydration`: call
 * `useAppSettingsStore.persist.rehydrate()` after mount.
 */
export const useAppSettingsStore = create<AppSettingsState>()(
  persist(
    (set) => ({
      ...defaultAppSettings(),
      hydrated: false,
      setDefaultModel: (outputType, modelId) =>
        set((s) => ({ defaultModels: { ...s.defaultModels, [outputType]: modelId } })),
      resetDefaultModels: () => set({ defaultModels: {} }),
      reset: () => set(defaultAppSettings()),
    }),
    {
      name: APP_SETTINGS_STORAGE_KEY,
      version: APP_SETTINGS_STORAGE_VERSION,
      storage: serverJsonStorage(),
      partialize: ({ defaultModels }) => ({ defaultModels }),
      merge: (persisted, current) => ({ ...current, ...parseAppSettings(persisted) }),
      skipHydration: true,
      onRehydrateStorage: () => () => useAppSettingsStore.setState({ hydrated: true }),
    },
  ),
);

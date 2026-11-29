import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  DEFAULT_THEME_PREFERENCE,
  UI_STORAGE_KEY,
  type ThemePreference,
} from '@config/theme_config';

interface UiState {
  themePreference: ThemePreference;
  navCollapsed: boolean;
  /** True once persisted state has loaded. Not persisted. */
  hydrated: boolean;
  setThemePreference: (preference: ThemePreference) => void;
  toggleNav: () => void;
}

/**
 * App-wide UI state, persisted to localStorage. `skipHydration` keeps the first client render
 * identical to the server render; src/components/shell/UiSync.tsx rehydrates after mount.
 * The pre-paint script (src/lib/theme/themeInitScript.ts) reads the same storage key.
 */
export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      themePreference: DEFAULT_THEME_PREFERENCE,
      navCollapsed: false,
      hydrated: false,
      setThemePreference: (themePreference) => set({ themePreference }),
      toggleNav: () => set((s) => ({ navCollapsed: !s.navCollapsed })),
    }),
    {
      name: UI_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: ({ themePreference, navCollapsed }) => ({ themePreference, navCollapsed }),
      skipHydration: true,
      onRehydrateStorage: () => () => useUiStore.setState({ hydrated: true }),
    },
  ),
);

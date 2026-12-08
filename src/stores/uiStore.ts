import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  ACCENT_INTENSITIES,
  DEFAULT_ACCENT_INTENSITY,
  DEFAULT_DENSITY,
  DEFAULT_THEME_PREFERENCE,
  DENSITIES,
  THEME_PREFERENCES,
  UI_STORAGE_KEY,
  type AccentIntensity,
  type Density,
  type ThemePreference,
} from '@config/theme_config';
import { COMPACT_DEFAULT_PANEL, PANEL_IDS, type PanelId } from '@config/panel_config';

/** The Appearance settings. Kept here (not in appSettingsStore) because the pre-paint script reads them. */
export interface Appearance {
  themePreference: ThemePreference;
  accentIntensity: AccentIntensity;
  density: Density;
}

export const DEFAULT_APPEARANCE: Appearance = {
  themePreference: DEFAULT_THEME_PREFERENCE,
  accentIntensity: DEFAULT_ACCENT_INTENSITY,
  density: DEFAULT_DENSITY,
};

interface PersistedUi extends Appearance {
  navCollapsed: boolean;
  /** The panel the Workspace's single-panel view (small screens) shows. */
  compactPanel: PanelId;
}

interface UiState extends PersistedUi {
  /** True once persisted state has loaded. Not persisted. */
  hydrated: boolean;
  setThemePreference: (preference: ThemePreference) => void;
  setAccentIntensity: (intensity: AccentIntensity) => void;
  setDensity: (density: Density) => void;
  /** Restores theme, accent intensity, and density to their defaults. */
  resetAppearance: () => void;
  toggleNav: () => void;
  setCompactPanel: (id: PanelId) => void;
}

function oneOf<T extends string>(options: readonly T[], value: unknown, fallback: T): T {
  return options.includes(value as T) ? (value as T) : fallback;
}

/** Reads stored UI state. Unknown values (e.g. an option that was removed) become the defaults. */
export function readPersistedUi(persisted: unknown): PersistedUi {
  const p = (persisted ?? {}) as Partial<UiState>;
  const d = DEFAULT_APPEARANCE;
  return {
    themePreference: oneOf(THEME_PREFERENCES, p.themePreference, d.themePreference),
    accentIntensity: oneOf(ACCENT_INTENSITIES, p.accentIntensity, d.accentIntensity),
    density: oneOf(DENSITIES, p.density, d.density),
    navCollapsed: p.navCollapsed === true,
    compactPanel: oneOf(PANEL_IDS, p.compactPanel, COMPACT_DEFAULT_PANEL),
  };
}

/**
 * App-wide UI state, persisted to localStorage. `skipHydration` keeps the first client render
 * identical to the server render; src/components/shell/UiSync.tsx rehydrates after mount.
 * The pre-paint script (src/lib/theme/themeInitScript.ts) reads the same storage key.
 */
export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      ...DEFAULT_APPEARANCE,
      navCollapsed: false,
      compactPanel: COMPACT_DEFAULT_PANEL,
      hydrated: false,
      setThemePreference: (themePreference) => set({ themePreference }),
      setAccentIntensity: (accentIntensity) => set({ accentIntensity }),
      setDensity: (density) => set({ density }),
      resetAppearance: () => set(DEFAULT_APPEARANCE),
      toggleNav: () => set((s) => ({ navCollapsed: !s.navCollapsed })),
      setCompactPanel: (compactPanel) => set({ compactPanel }),
    }),
    {
      name: UI_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: ({
        themePreference,
        accentIntensity,
        density,
        navCollapsed,
        compactPanel,
      }): PersistedUi => ({
        themePreference,
        accentIntensity,
        density,
        navCollapsed,
        compactPanel,
      }),
      merge: (persisted, current) => ({ ...current, ...readPersistedUi(persisted) }),
      skipHydration: true,
      onRehydrateStorage: () => () => useUiStore.setState({ hydrated: true }),
    },
  ),
);

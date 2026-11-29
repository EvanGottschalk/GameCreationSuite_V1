import type { ThemeMode, ThemePreference } from '@config/theme_config';

/** Resolves the user's preference to a concrete theme. `prefersLight` comes from matchMedia. */
export function resolveTheme(preference: ThemePreference, prefersLight: boolean): ThemeMode {
  if (preference === 'system') return prefersLight ? 'light' : 'dark';
  return preference;
}

'use client';

import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react';
import { THEME_PREFERENCES, type ThemePreference } from '@config/theme_config';
import { THEME_SWITCHER_TEXT } from '@config/ui_config';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { useUiStore } from '@/stores/uiStore';

const ICONS: Record<ThemePreference, LucideIcon> = {
  system: Monitor,
  light: Sun,
  dark: Moon,
};

const OPTIONS = THEME_PREFERENCES.map((value) => ({
  value,
  label: THEME_SWITCHER_TEXT.options[value],
  icon: ICONS[value],
}));

export interface ThemeSwitcherProps {
  /** `compact`: icon-only segmented control (NavRail). `full`: labeled options (Settings). */
  variant?: 'compact' | 'full';
  className?: string;
}

/** Radio group for system / light / dark. */
export function ThemeSwitcher({ variant = 'compact', className }: ThemeSwitcherProps) {
  const preference = useUiStore((s) => s.themePreference);
  const hydrated = useUiStore((s) => s.hydrated);
  const setPreference = useUiStore((s) => s.setThemePreference);

  return (
    <SegmentedControl
      label={THEME_SWITCHER_TEXT.groupLabel}
      options={OPTIONS}
      // Before hydration we don't know the saved choice, so nothing shows as checked.
      value={hydrated ? preference : undefined}
      onChange={setPreference}
      iconOnly={variant === 'compact'}
      className={className}
    />
  );
}

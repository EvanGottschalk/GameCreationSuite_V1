'use client';

import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react';
import { THEME_PREFERENCES, type ThemePreference } from '@config/theme_config';
import { THEME_SWITCHER_TEXT } from '@config/ui_config';
import { cn } from '@/lib/cn';
import { useUiStore } from '@/stores/uiStore';

const ICONS: Record<ThemePreference, LucideIcon> = {
  system: Monitor,
  light: Sun,
  dark: Moon,
};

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
    <div
      role="radiogroup"
      aria-label={THEME_SWITCHER_TEXT.groupLabel}
      className={cn(
        'inline-flex gap-0.5 rounded-control border border-line bg-surface-sunken p-0.5',
        className,
      )}
    >
      {THEME_PREFERENCES.map((option) => {
        const Icon = ICONS[option];
        // Before hydration we don't know the saved choice, so nothing shows as checked.
        const checked = hydrated && preference === option;
        const label = THEME_SWITCHER_TEXT.options[option];
        return (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={variant === 'compact' ? label : undefined}
            title={variant === 'compact' ? label : undefined}
            onClick={() => setPreference(option)}
            className={cn(
              'inline-flex items-center justify-center gap-2 rounded-input transition-colors duration-fast',
              variant === 'compact' ? 'size-7' : 'h-8 px-3 text-sm',
              checked ? 'bg-surface-raised text-fg shadow-panel' : 'text-fg-muted hover:text-fg',
            )}
          >
            <Icon size={15} aria-hidden />
            {variant === 'full' && label}
          </button>
        );
      })}
    </div>
  );
}

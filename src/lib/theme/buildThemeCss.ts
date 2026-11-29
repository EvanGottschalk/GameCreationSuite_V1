import {
  FALLBACK_THEME_MODE,
  THEME_ATTRIBUTE,
  THEME_COLORS,
  THEME_MODES,
  THEME_MOTION,
  THEME_RADII,
} from '@config/theme_config';
import { DOCK, DOCK_UNITLESS } from '@config/panel_config';
import { SHELL, TOOLTIP } from '@config/ui_config';

// Must match the var() references in src/app/globals.css.
export const CSS_VAR_PREFIX = '--gcs-';

function declarations(entries: Record<string, string | number>, suffix = ''): string {
  return Object.entries(entries)
    .map(([key, value]) => `${CSS_VAR_PREFIX}${key}:${value}${suffix};`)
    .join('');
}

function kebab(key: string): string {
  return key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
}

function prefixed(group: string, entries: Record<string, string | number>) {
  return Object.fromEntries(Object.entries(entries).map(([k, v]) => [`${group}-${kebab(k)}`, v]));
}

/**
 * Turns config/theme_config.ts + shell sizes into CSS variables.
 * - `:root` holds the mode-independent tokens and the fallback mode's colors (used before the
 *   pre-paint script runs or if JS is disabled).
 * - `:root[data-theme="<mode>"]` holds each mode's colors plus `color-scheme`.
 */
export function buildThemeCss(): string {
  const shared =
    declarations(prefixed('radius', THEME_RADII)) +
    declarations(prefixed('dur', THEME_MOTION), 'ms') +
    declarations(prefixed('shell', SHELL), 'px') +
    declarations(prefixed('dock', DOCK), 'px') +
    declarations(prefixed('dock', DOCK_UNITLESS)) +
    declarations({ 'tooltip-delay': TOOLTIP.openDelayMs }, 'ms');

  const root = `:root{${shared}${declarations(THEME_COLORS[FALLBACK_THEME_MODE])}color-scheme:${FALLBACK_THEME_MODE};}`;

  const modes = THEME_MODES.map(
    (mode) =>
      `:root[${THEME_ATTRIBUTE}="${mode}"]{${declarations(THEME_COLORS[mode])}color-scheme:${mode};}`,
  ).join('');

  return root + modes;
}

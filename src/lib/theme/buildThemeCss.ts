import {
  ACCENT_ATTRIBUTE,
  ACCENT_COLOR_OVERRIDES,
  DEFAULT_DENSITY,
  DENSITIES,
  DENSITY_ATTRIBUTE,
  DENSITY_TOKENS,
  FALLBACK_THEME_MODE,
  THEME_ATTRIBUTE,
  type Density,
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
 * - `:root[data-theme="<mode>"][data-accent="<intensity>"]` overrides the accent tokens.
 * - `:root[data-density="<density>"]` overrides spacing and bar sizes (non-default densities).
 */
export function buildThemeCss(): string {
  const shared =
    declarations(prefixed('radius', THEME_RADII)) +
    declarations(prefixed('dur', THEME_MOTION), 'ms') +
    declarations(prefixed('shell', SHELL), 'px') +
    declarations(prefixed('dock', DOCK), 'px') +
    declarations(prefixed('dock', DOCK_UNITLESS)) +
    declarations({ 'tooltip-delay': TOOLTIP.openDelayMs }, 'ms') +
    declarations({ spacing: DENSITY_TOKENS[DEFAULT_DENSITY].spacing });

  const root = `:root{${shared}${declarations(THEME_COLORS[FALLBACK_THEME_MODE])}color-scheme:${FALLBACK_THEME_MODE};}`;

  const modes = THEME_MODES.map(
    (mode) =>
      `:root[${THEME_ATTRIBUTE}="${mode}"]{${declarations(THEME_COLORS[mode])}color-scheme:${mode};}`,
  ).join('');

  // Accent intensity: only the accent tokens change, per mode. `:root[theme][accent]` outranks
  // the plain mode block.
  const accents = (Object.keys(ACCENT_COLOR_OVERRIDES) as (keyof typeof ACCENT_COLOR_OVERRIDES)[])
    .flatMap((intensity) =>
      THEME_MODES.map(
        (mode) =>
          `:root[${THEME_ATTRIBUTE}="${mode}"][${ACCENT_ATTRIBUTE}="${intensity}"]{${declarations(ACCENT_COLOR_OVERRIDES[intensity][mode])}}`,
      ),
    )
    .join('');

  // Density: the default density lives in :root; others override spacing and bar sizes.
  const densities = DENSITIES.filter((d) => d !== DEFAULT_DENSITY)
    .map((density) => `:root[${DENSITY_ATTRIBUTE}="${density}"]{${densityDeclarations(density)}}`)
    .join('');

  return root + modes + accents + densities;
}

function densityDeclarations(density: Density): string {
  const tokens = DENSITY_TOKENS[density];
  return (
    declarations({ spacing: tokens.spacing }) +
    declarations(prefixed('shell', tokens.shell), 'px') +
    declarations(prefixed('dock', tokens.dock), 'px')
  );
}

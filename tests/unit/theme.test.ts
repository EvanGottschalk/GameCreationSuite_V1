import { describe, expect, it } from 'vitest';
import { THEME_COLORS, THEME_MODES } from '@config/theme_config';
import { buildThemeCss, CSS_VAR_PREFIX } from '@/lib/theme/buildThemeCss';
import { resolveTheme } from '@/lib/theme/resolveTheme';

describe('resolveTheme', () => {
  it('follows the system setting for "system"', () => {
    expect(resolveTheme('system', true)).toBe('light');
    expect(resolveTheme('system', false)).toBe('dark');
  });

  it('uses explicit choices as-is', () => {
    expect(resolveTheme('light', false)).toBe('light');
    expect(resolveTheme('dark', true)).toBe('dark');
  });
});

describe('theme config', () => {
  it('defines the same color tokens for every mode', () => {
    const [first, ...rest] = THEME_MODES.map((m) => Object.keys(THEME_COLORS[m]).sort());
    rest.forEach((keys) => expect(keys).toEqual(first));
  });
});

describe('buildThemeCss', () => {
  const css = buildThemeCss();

  it('emits a block per mode', () => {
    THEME_MODES.forEach((mode) => expect(css).toContain(`="${mode}"]{`));
  });

  it('emits every color token as a CSS variable', () => {
    Object.keys(THEME_COLORS.dark).forEach((token) =>
      expect(css).toContain(`${CSS_VAR_PREFIX}${token}:`),
    );
  });

  it('emits shell sizes in px and durations in ms', () => {
    expect(css).toMatch(new RegExp(`${CSS_VAR_PREFIX}shell-rail-width-expanded:\\d+px;`));
    expect(css).toMatch(new RegExp(`${CSS_VAR_PREFIX}dur-fast:\\d+ms;`));
  });
});

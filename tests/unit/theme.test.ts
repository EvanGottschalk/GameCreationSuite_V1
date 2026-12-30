import { describe, expect, it } from 'vitest';
import {
  DEFAULT_THEME_PREFERENCE,
  THEME_ATTRIBUTE,
  THEME_COLORS,
  THEME_MODES,
  UI_STORAGE_KEY,
} from '@config/theme_config';
import { buildThemeCss, CSS_VAR_PREFIX } from '@/lib/theme/buildThemeCss';
import { buildThemeInitScript } from '@/lib/theme/themeInitScript';
import { readPersistedUi } from '@/stores/uiStore';

describe('theme choice', () => {
  it('keeps light and dark, and turns the removed "system" into the default', () => {
    expect(readPersistedUi({ themePreference: 'light' }).themePreference).toBe('light');
    expect(readPersistedUi({ themePreference: 'dark' }).themePreference).toBe('dark');
    expect(readPersistedUi({ themePreference: 'system' }).themePreference).toBe(
      DEFAULT_THEME_PREFERENCE,
    );
  });

  // Runs the pre-paint script against a fake <html> and localStorage.
  const themeBeforePaint = (saved: unknown) => {
    const attrs: Record<string, string> = {};
    const fakeDocument = {
      documentElement: { setAttribute: (k: string, v: string) => (attrs[k] = v) },
    };
    const fakeStorage = {
      getItem: (key: string) => (key === UI_STORAGE_KEY ? JSON.stringify({ state: saved }) : null),
    };
    new Function('document', 'localStorage', buildThemeInitScript())(fakeDocument, fakeStorage);
    return attrs[THEME_ATTRIBUTE];
  };

  it('applies the same choice before first paint', () => {
    expect(themeBeforePaint({ themePreference: 'light' })).toBe('light');
    expect(themeBeforePaint({ themePreference: 'system' })).toBe(DEFAULT_THEME_PREFERENCE);
    expect(themeBeforePaint({})).toBe(DEFAULT_THEME_PREFERENCE);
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

import { describe, expect, it } from 'vitest';
import {
  ACCENT_COLOR_OVERRIDES,
  ACCENT_INTENSITIES,
  CONTRAST_MIN,
  CONTRAST_PAIRS,
  THEME_COLORS,
  THEME_MODES,
  type AccentIntensity,
  type ThemeMode,
} from '@config/theme_config';
import { contrastRatio, parseHex } from '@/lib/theme/contrast';

/** The colors in effect for one theme and accent strength. */
function palette(mode: ThemeMode, accent: AccentIntensity): Record<string, string> {
  const overrides = accent === 'standard' ? {} : ACCENT_COLOR_OVERRIDES[accent][mode];
  return { ...THEME_COLORS[mode], ...overrides };
}

describe('contrast math', () => {
  it('matches known WCAG values', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#777777', '#FFFFFF')).toBeCloseTo(4.48, 2);
    expect(contrastRatio('#FFF', '#FFFFFF')).toBe(1);
  });

  it('rejects colors it cannot read', () => {
    expect(() => parseHex('rgba(0,0,0,1)')).toThrow();
  });
});

describe('theme contrast', () => {
  for (const mode of THEME_MODES) {
    for (const accent of ACCENT_INTENSITIES) {
      it(`${mode} theme, ${accent} accent meets every requirement`, () => {
        const colors = palette(mode, accent);
        const failures: string[] = [];
        for (const pair of CONTRAST_PAIRS) {
          for (const bg of pair.on) {
            const ratio = contrastRatio(colors[pair.fg], colors[bg]);
            if (ratio < CONTRAST_MIN[pair.min]) {
              failures.push(`${pair.fg} on ${bg}: ${ratio.toFixed(2)} < ${CONTRAST_MIN[pair.min]}`);
            }
          }
        }
        expect(failures).toEqual([]);
      });
    }
  }
});

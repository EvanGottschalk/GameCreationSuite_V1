import type { SerializedDockview } from 'dockview-react';
import { describe, expect, it } from 'vitest';
import {
  APP_SETTINGS_STORAGE_KEY,
  SETTINGS_SECTION_IDS,
  APP_SETTINGS_TEXT,
} from '@config/app_settings_config';
import { ASSETS_STORAGE_KEY, SELECTION_STORAGE_KEY } from '@config/assets_config';
import { SYNCED_DOCUMENTS } from '@config/data_config';
import { OUTPUT_TYPES } from '@config/generation_config';
import { WORKSPACE_STORAGE_KEY, FACTORY_DEFAULT_PRESET_ID } from '@config/panel_config';
import { ACTIVE_PROJECT_STORAGE_KEY, PROJECTS_STORAGE_KEY } from '@config/projects_config';
import { DEFAULT_MODELS, MODELS, PROVIDERS } from '@config/providers_config';
import {
  ACCENT_ATTRIBUTE,
  ACCENT_COLOR_OVERRIDES,
  DENSITY_ATTRIBUTE,
  DENSITY_TOKENS,
  THEME_COLORS,
  THEME_MODES,
  UI_STORAGE_KEY,
} from '@config/theme_config';
import { DOCK } from '@config/panel_config';
import { SHELL } from '@config/ui_config';
import { formatBytes, usageRows } from '@/features/settings/storageUsage';
import { useLayoutStore } from '@/features/workspace/layoutStore';
import { modelsFor, resolveModel } from '@/lib/models';
import { parseAppSettings } from '@/lib/schemas/appSettings';
import { providerKeyStatus } from '@/lib/server/providerStatus';
import { buildThemeCss, CSS_VAR_PREFIX } from '@/lib/theme/buildThemeCss';
import { buildThemeInitScript } from '@/lib/theme/themeInitScript';
import { DEFAULT_APPEARANCE, readPersistedUi, useUiStore } from '@/stores/uiStore';

describe('appearance config', () => {
  it('accent overrides only touch tokens that exist, in every mode', () => {
    for (const intensity of Object.values(ACCENT_COLOR_OVERRIDES)) {
      for (const mode of THEME_MODES) {
        Object.keys(intensity[mode]).forEach((token) =>
          expect(THEME_COLORS[mode]).toHaveProperty(token),
        );
      }
    }
  });

  it('density overrides only touch existing shell and dock sizes', () => {
    for (const tokens of Object.values(DENSITY_TOKENS)) {
      Object.keys(tokens.shell).forEach((k) => expect(SHELL).toHaveProperty(k));
      Object.keys(tokens.dock).forEach((k) => expect(DOCK).toHaveProperty(k));
    }
  });
});

describe('buildThemeCss appearance blocks', () => {
  const css = buildThemeCss();

  it('emits an accent block per intensity and mode', () => {
    for (const intensity of Object.keys(ACCENT_COLOR_OVERRIDES)) {
      for (const mode of THEME_MODES) {
        expect(css).toContain(`[${ACCENT_ATTRIBUTE}="${intensity}"]`);
        expect(css).toContain(`[data-theme="${mode}"][${ACCENT_ATTRIBUTE}="${intensity}"]{`);
      }
    }
  });

  it('sets the base spacing and a compact density block', () => {
    expect(css).toContain(`${CSS_VAR_PREFIX}spacing:${DENSITY_TOKENS.comfortable.spacing};`);
    expect(css).toContain(
      `:root[${DENSITY_ATTRIBUTE}="compact"]{${CSS_VAR_PREFIX}spacing:${DENSITY_TOKENS.compact.spacing};`,
    );
    const compact = css.slice(css.indexOf(`[${DENSITY_ATTRIBUTE}="compact"]`));
    expect(compact).toContain(
      `${CSS_VAR_PREFIX}dock-tab-bar-height:${DENSITY_TOKENS.compact.dock.tabBarHeight}px;`,
    );
  });

  it('the pre-paint script sets the accent and density attributes', () => {
    const script = buildThemeInitScript();
    expect(script).toContain(ACCENT_ATTRIBUTE);
    expect(script).toContain(DENSITY_ATTRIBUTE);
  });
});

describe('uiStore', () => {
  it('keeps valid stored appearance', () => {
    const merged = readPersistedUi({
      themePreference: 'light',
      accentIntensity: 'vivid',
      density: 'compact',
    });
    expect(merged).toMatchObject({
      themePreference: 'light',
      accentIntensity: 'vivid',
      density: 'compact',
    });
  });

  it('falls back to defaults for unknown stored values', () => {
    const merged = readPersistedUi({ accentIntensity: 'neon', density: 7 });
    expect(merged).toMatchObject({
      accentIntensity: DEFAULT_APPEARANCE.accentIntensity,
      density: DEFAULT_APPEARANCE.density,
    });
  });

  it('resetAppearance restores every appearance default', () => {
    const s = useUiStore.getState();
    s.setThemePreference('light');
    s.setAccentIntensity('subtle');
    s.setDensity('compact');
    s.resetAppearance();
    expect(useUiStore.getState()).toMatchObject(DEFAULT_APPEARANCE);
  });
});

describe('model catalog', () => {
  it('has unique ids and a valid default for each available output type', () => {
    expect(new Set(MODELS.map((m) => m.id)).size).toBe(MODELS.length);
    for (const type of OUTPUT_TYPES.filter((t) => t.available)) {
      const id = DEFAULT_MODELS[type.id];
      expect(id).toBeDefined();
      expect(modelsFor(type.id).some((m) => m.id === id)).toBe(true);
    }
  });

  it('every model belongs to a known provider', () => {
    const providers = new Set(PROVIDERS.map((p) => p.id));
    MODELS.forEach((m) => expect(providers.has(m.provider)).toBe(true));
  });
});

describe('resolveModel', () => {
  const [first, second] = modelsFor('image');

  it('prefers the project override, then the app setting, then the config default', () => {
    expect(resolveModel('image', { image: second.id }, { image: first.id })?.id).toBe(second.id);
    expect(resolveModel('image', undefined, { image: second.id })?.id).toBe(second.id);
    expect(resolveModel('image')?.id).toBe(DEFAULT_MODELS.image);
  });

  it('skips unknown models and models for another output type', () => {
    const video = modelsFor('video_loop')[0];
    expect(resolveModel('image', { image: 'gone/model' })?.id).toBe(DEFAULT_MODELS.image);
    expect(resolveModel('image', { image: video.id })?.id).toBe(DEFAULT_MODELS.image);
  });

  it('returns undefined when nothing supports the output type', () => {
    expect(resolveModel('sprite_sheet')).toBeUndefined();
  });
});

describe('parseAppSettings', () => {
  it('accepts valid settings', () => {
    expect(parseAppSettings({ defaultModels: { image: 'a/b' } })).toEqual({
      defaultModels: { image: 'a/b' },
    });
  });

  it('falls back to defaults for unreadable data', () => {
    expect(parseAppSettings({ defaultModels: { image: 3 } })).toEqual({ defaultModels: {} });
    expect(parseAppSettings(null)).toEqual({ defaultModels: {} });
    expect(parseAppSettings({ defaultModels: { audio: 'x' } })).toEqual({ defaultModels: {} });
  });
});

describe('providerKeyStatus', () => {
  it('reports whether each available provider key is set, never the key', () => {
    const res = providerKeyStatus({ FAL_KEY: 'secret-value', ANTHROPIC_API_KEY: 'other' });
    expect(res).toEqual({
      providers: {
        fal: { keyConfigured: true },
        cloudflare: { keyConfigured: false },
        anthropic: { keyConfigured: true },
      },
    });
    expect(JSON.stringify(res)).not.toContain('secret-value');
  });

  it('treats empty or blank keys as missing', () => {
    expect(providerKeyStatus({ FAL_KEY: '  ' }).providers.fal?.keyConfigured).toBe(false);
    expect(providerKeyStatus({}).providers.fal?.keyConfigured).toBe(false);
  });
});

describe('storage usage', () => {
  it('syncs every per-user store except appearance and the last-open project', () => {
    [WORKSPACE_STORAGE_KEY, APP_SETTINGS_STORAGE_KEY, SELECTION_STORAGE_KEY].forEach((key) =>
      expect(SYNCED_DOCUMENTS).toContain(key),
    );
    [UI_STORAGE_KEY, ACTIVE_PROJECT_STORAGE_KEY, PROJECTS_STORAGE_KEY, ASSETS_STORAGE_KEY].forEach(
      (key) => expect(SYNCED_DOCUMENTS).not.toContain(key),
    );
  });

  it('shows each kind of request against its daily limit', () => {
    const rows = usageRows({
      usage: { generate: 150, copy: 0, upload: 5 },
      limits: {
        generate: { perMinute: 10, perDay: 300 },
        copy: { perMinute: 10, perDay: 0 },
        upload: { perMinute: 10, perDay: 2 },
      },
    });
    expect(rows.map((r) => [r.kind, r.ratio])).toEqual([
      ['generate', 0.5],
      ['copy', 1],
      ['upload', 1],
    ]);
  });

  it('formats bytes', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(20 * 1024)).toBe('20 KB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5 MB');
  });
});

describe('layoutStore.resetAll', () => {
  it('deletes user presets and returns to the factory default', () => {
    const store = useLayoutStore.getState();
    const layout = {
      grid: {
        orientation: 'HORIZONTAL',
        width: 800,
        height: 600,
        root: { type: 'leaf', size: 800, data: { id: 'a', views: ['generation'] } },
      },
      panels: {},
    } as unknown as SerializedDockview;
    const id = store.addUserPreset('Mine', layout);
    store.setDefaultPreset(id);
    store.saveCurrentLayout(layout);
    useLayoutStore.getState().resetAll();
    expect(useLayoutStore.getState()).toMatchObject({
      userPresets: [],
      currentLayout: null,
      defaultPresetId: FACTORY_DEFAULT_PRESET_ID,
      activePresetId: FACTORY_DEFAULT_PRESET_ID,
      modified: false,
    });
  });
});

describe('settings text', () => {
  it('names every section', () => {
    SETTINGS_SECTION_IDS.forEach((id) => expect(APP_SETTINGS_TEXT.sections[id]).toBeTruthy());
  });
});

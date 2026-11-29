import type { SerializedDockview } from 'dockview-react';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  BUILT_IN_PRESETS,
  FACTORY_DEFAULT_PRESET_ID,
  PANEL_IDS,
  PANELS,
  PRESET_DIALOG_TEXT,
} from '@config/panel_config';
import { layoutSignature } from '@/features/workspace/layoutSignature';
import { presetNameError, useLayoutStore } from '@/features/workspace/layoutStore';
import { findBuiltInPreset, validatePresetSteps } from '@/features/workspace/presets';

describe('built-in presets', () => {
  it.each(BUILT_IN_PRESETS.map((p) => [p.name, p] as const))('%s is a valid build', (_, p) => {
    expect(validatePresetSteps(p.steps)).toEqual([]);
  });

  it('have unique ids and names, and include the factory default', () => {
    expect(new Set(BUILT_IN_PRESETS.map((p) => p.id)).size).toBe(BUILT_IN_PRESETS.length);
    expect(new Set(BUILT_IN_PRESETS.map((p) => p.name)).size).toBe(BUILT_IN_PRESETS.length);
    expect(findBuiltInPreset(FACTORY_DEFAULT_PRESET_ID)).toBeDefined();
  });

  it('only use registered panel types', () => {
    const panelIds = new Set<string>(PANEL_IDS);
    for (const step of BUILT_IN_PRESETS.flatMap((p) => p.steps)) {
      expect(panelIds.has(step.panel)).toBe(true);
    }
    PANEL_IDS.forEach((id) => expect(PANELS[id]).toBeDefined());
  });

  it('validation catches bad references and repeats', () => {
    expect(
      validatePresetSteps([
        { panel: 'generation' },
        { panel: 'preview', ref: 'inspector', direction: 'right' },
        { panel: 'generation', ref: 'preview' },
      ]),
    ).toHaveLength(2);
  });
});

/** A two-column layout: `left` and `right` panels, with the given pixel sizes. */
function twoColumn(
  left: string[],
  right: string[],
  sizes: [number, number],
  width = sizes[0] + sizes[1],
): SerializedDockview {
  const leaf = (views: string[], size: number, id: string) => ({
    type: 'leaf' as const,
    size,
    data: { id, views, activeView: views[0] },
  });
  return {
    grid: {
      orientation: 'HORIZONTAL' as SerializedDockview['grid']['orientation'],
      width,
      height: 600,
      root: {
        type: 'branch',
        size: 600,
        data: [leaf(left, sizes[0], 'a'), leaf(right, sizes[1], 'b')],
      },
    },
    panels: {},
  };
}

describe('layoutSignature', () => {
  it('ignores window size when proportions stay the same', () => {
    expect(layoutSignature(twoColumn(['a'], ['b'], [300, 700]))).toBe(
      layoutSignature(twoColumn(['a'], ['b'], [450, 1050])),
    );
  });

  it('ignores group ids, which change every time a preset is built', () => {
    const one = twoColumn(['a'], ['b'], [300, 700]);
    const two = structuredClone(one);
    (two.grid.root.data as { data: { id: string } }[])[0].data.id = 'z';
    expect(layoutSignature(one)).toBe(layoutSignature(two));
  });

  it('notices resized splits, moved panels, and added tabs', () => {
    const base = layoutSignature(twoColumn(['a'], ['b'], [300, 700]));
    expect(layoutSignature(twoColumn(['a'], ['b'], [500, 500]))).not.toBe(base);
    expect(layoutSignature(twoColumn(['b'], ['a'], [300, 700]))).not.toBe(base);
    expect(layoutSignature(twoColumn(['a', 'c'], ['b'], [300, 700]))).not.toBe(base);
  });
});

describe('layout store', () => {
  const layout = twoColumn(['generation'], ['preview'], [400, 600]);

  beforeEach(() => {
    useLayoutStore.setState({
      userPresets: [],
      activePresetId: FACTORY_DEFAULT_PRESET_ID,
      defaultPresetId: FACTORY_DEFAULT_PRESET_ID,
      presetSignature: '',
      modified: false,
      currentLayout: null,
    });
  });

  it('marks the layout modified only when it differs from the applied preset', () => {
    const s = useLayoutStore.getState();
    s.markPresetApplied('review', layout);
    s.saveCurrentLayout(twoColumn(['generation'], ['preview'], [600, 900]));
    expect(useLayoutStore.getState().modified).toBe(false);
    s.saveCurrentLayout(twoColumn(['generation', 'inspector'], ['preview'], [400, 600]));
    expect(useLayoutStore.getState().modified).toBe(true);
  });

  it('saves, renames, and deletes user presets, repairing the default', () => {
    const s = useLayoutStore.getState();
    const id = s.addUserPreset('Sprint', layout);
    expect(useLayoutStore.getState().activePresetId).toBe(id);
    s.setDefaultPreset(id);
    s.renameUserPreset(id, 'Sprint 2');
    expect(useLayoutStore.getState().userPresets[0].name).toBe('Sprint 2');
    s.deleteUserPreset(id);
    const after = useLayoutStore.getState();
    expect(after.userPresets).toEqual([]);
    expect(after.defaultPresetId).toBe(FACTORY_DEFAULT_PRESET_ID);
    expect(after.activePresetId).toBe(FACTORY_DEFAULT_PRESET_ID);
  });

  it('rejects empty and duplicate preset names, ignoring case', () => {
    const presets = [{ id: 'user-1', name: 'Sprint', layout }];
    expect(presetNameError('  ', presets)).toBe(PRESET_DIALOG_TEXT.nameRequired);
    expect(presetNameError('generate', presets)).toBe(PRESET_DIALOG_TEXT.nameTaken);
    expect(presetNameError('SPRINT', presets)).toBe(PRESET_DIALOG_TEXT.nameTaken);
    expect(presetNameError('Sprint', presets, 'user-1')).toBeUndefined();
    expect(presetNameError('Boss fight', presets)).toBeUndefined();
  });
});

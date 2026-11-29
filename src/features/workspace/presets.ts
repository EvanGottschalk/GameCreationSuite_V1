import type { AddPanelOptions, DockviewApi } from 'dockview-react';
import {
  BUILT_IN_PRESETS,
  PANELS,
  type BuiltInPreset,
  type PanelId,
  type PresetStep,
} from '@config/panel_config';

export function findBuiltInPreset(id: string): BuiltInPreset | undefined {
  return BUILT_IN_PRESETS.find((p) => p.id === id);
}

/**
 * Returns a list of problems with a preset definition (empty when it is valid): every panel at
 * most once, the first step has no reference, later steps reference a panel added earlier.
 */
export function validatePresetSteps(steps: PresetStep[]): string[] {
  const problems: string[] = [];
  const added = new Set<PanelId>();
  steps.forEach((step, i) => {
    if (added.has(step.panel)) problems.push(`step ${i}: ${step.panel} is added twice`);
    if (i === 0 && step.ref) problems.push('step 0: the first panel cannot have a reference');
    if (i > 0 && (!step.ref || !added.has(step.ref))) {
      problems.push(`step ${i}: reference ${String(step.ref)} has not been added yet`);
    }
    for (const ratio of [step.widthRatio, step.heightRatio]) {
      if (ratio !== undefined && (ratio <= 0 || ratio >= 1)) {
        problems.push(`step ${i}: size ratios must be between 0 and 1`);
      }
    }
    added.add(step.panel);
  });
  return problems;
}

interface BasePanelOptions {
  id: PanelId;
  component: PanelId;
  title: string;
  params: NonNullable<PresetStep['params']>;
  minimumWidth: number;
  minimumHeight: number;
}

/** dockview addPanel options for one panel type, without placement. */
export function panelOptions(id: PanelId, params?: PresetStep['params']): BasePanelOptions {
  const meta = PANELS[id];
  return {
    id,
    component: id,
    title: meta.title,
    params: params ?? {},
    minimumWidth: meta.minWidth,
    minimumHeight: meta.minHeight,
  };
}

/** Replaces whatever is in the dock with a built-in preset. */
export function applyBuiltInPreset(api: DockviewApi, preset: BuiltInPreset): void {
  api.clear();
  for (const step of preset.steps) {
    const options: AddPanelOptions = {
      ...panelOptions(step.panel, step.params),
      inactive: step.inactive,
    };
    if (step.ref) {
      options.position = { referencePanel: step.ref, direction: step.direction ?? 'within' };
    }
    api.addPanel(options);
  }
  // Later splits shrink earlier groups, so set each group's final share once everything exists.
  for (const step of preset.steps) {
    if (!step.widthRatio && !step.heightRatio) continue;
    api.getPanel(step.panel)?.group.api.setSize({
      width: step.widthRatio ? Math.round(api.width * step.widthRatio) : undefined,
      height: step.heightRatio ? Math.round(api.height * step.heightRatio) : undefined,
    });
  }
  // Focus the first panel so the active-group styling starts somewhere predictable.
  api.getPanel(preset.steps[0].panel)?.api.setActive();
}

'use client';

import {
  DESKTOP_CONTROL_IDS,
  MOBILE_CONTROL_IDS,
  ORIENTATION_IDS,
  UI_PROFILE_DEFAULTS,
  UI_PROFILE_TEXT,
  UI_SIZE_IDS,
  type PlatformFocusId,
} from '@config/game_platform_config';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { SelectField } from '@/components/ui/Field';
import type { ProjectSettings } from '@/lib/schemas/project';

const text = UI_PROFILE_TEXT;
type Profiles = ProjectSettings['gameProfiles'];
type Value = keyof typeof text.values;

/**
 * Project Settings → Platforms: the running game's mobile and desktop UI profiles. "Default"
 * follows the Platform Focus, so changing the focus changes every value left on default.
 */
export function GameProfilesSection({
  focus,
  profiles,
  onChange,
}: {
  focus: PlatformFocusId;
  profiles: Profiles;
  onChange: (profiles: Profiles) => void;
}) {
  const defaults = UI_PROFILE_DEFAULTS[focus];

  function select<P extends 'mobile' | 'desktop', K extends 'orientation' | 'controls' | 'size'>(
    profile: P,
    key: K,
    label: string,
    ids: readonly Value[],
  ) {
    const current = profiles[profile][key as keyof Profiles[P]] as Value | undefined;
    const fallback = defaults[profile][key] as Value;
    return (
      <SelectField
        label={label}
        value={current ?? ''}
        options={[
          { value: '', label: text.useDefault(text.values[fallback]) },
          ...ids.map((id) => ({ value: id, label: text.values[id] })),
        ]}
        onChange={(e) => {
          const next = { ...profiles[profile] } as Record<string, unknown>;
          if (e.target.value) next[key] = e.target.value;
          else delete next[key];
          onChange({ ...profiles, [profile]: next });
        }}
      />
    );
  }

  const changed = Object.keys(profiles.mobile).length + Object.keys(profiles.desktop).length > 0;
  const safeArea = profiles.mobile.safeArea ?? defaults.mobile.safeArea;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h3 className="font-display text-sm font-semibold text-fg">{text.heading}</h3>
        <p className="text-sm text-fg-muted">{text.intro}</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <fieldset className="flex flex-col gap-3 rounded-tile border border-line bg-surface p-4">
          <legend className="px-1 text-sm font-medium text-fg">{text.profiles.mobile}</legend>
          {select('mobile', 'orientation', text.orientationLabel, ORIENTATION_IDS)}
          {select('mobile', 'controls', text.controlsLabel, MOBILE_CONTROL_IDS)}
          {select('mobile', 'size', text.sizeLabel, UI_SIZE_IDS)}
          <Checkbox
            label={text.safeAreaLabel}
            checked={safeArea}
            onChange={(e) =>
              onChange({ ...profiles, mobile: { ...profiles.mobile, safeArea: e.target.checked } })
            }
          />
        </fieldset>
        <fieldset className="flex flex-col gap-3 rounded-tile border border-line bg-surface p-4">
          <legend className="px-1 text-sm font-medium text-fg">{text.profiles.desktop}</legend>
          {select('desktop', 'orientation', text.orientationLabel, ORIENTATION_IDS)}
          {select('desktop', 'controls', text.controlsLabel, DESKTOP_CONTROL_IDS)}
          {select('desktop', 'size', text.sizeLabel, UI_SIZE_IDS)}
        </fieldset>
      </div>
      {changed && (
        <Button
          size="sm"
          variant="ghost"
          className="w-fit"
          onClick={() => onChange({ mobile: {}, desktop: {} })}
        >
          {text.reset}
        </Button>
      )}
    </div>
  );
}

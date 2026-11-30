'use client';

import { APP_SETTINGS_TEXT } from '@config/app_settings_config';
import { ACCENT_INTENSITIES, DENSITIES } from '@config/theme_config';
import { ThemeSwitcher } from '@/components/shell/ThemeSwitcher';
import { Button } from '@/components/ui/Button';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { toast } from '@/stores/toastStore';
import { useUiStore } from '@/stores/uiStore';
import { SettingGroup, SettingRow } from './SettingRow';

const text = APP_SETTINGS_TEXT.appearance;

const ACCENT_OPTIONS = ACCENT_INTENSITIES.map((value) => ({
  value,
  label: text.accentOptions[value],
}));
const DENSITY_OPTIONS = DENSITIES.map((value) => ({ value, label: text.densityOptions[value] }));

/** A few real controls in their selected states, so accent and density changes are easy to judge. */
function Preview() {
  return (
    <div
      aria-hidden
      className="flex flex-wrap items-center gap-3 rounded-tile border border-line bg-bg p-3"
    >
      <span className="flex h-tile items-center rounded-tile bg-accent-soft px-3 text-sm text-fg">
        {text.previewSelected}
      </span>
      <span className="flex h-tile items-center rounded-tile px-3 text-sm text-fg-muted">
        {text.previewItem}
      </span>
      <span className="ml-auto flex items-center gap-3">
        <span className="size-4 rounded-input border border-accent bg-accent" />
        <span className="h-8 rounded-control border border-line px-3 text-sm leading-8 text-fg outline-2 outline-offset-2 outline-focus outline-solid">
          {text.previewFocused}
        </span>
        <span className="h-9 rounded-control bg-accent px-4 text-sm leading-9 font-medium text-accent-contrast">
          {text.previewPrimary}
        </span>
      </span>
    </div>
  );
}

/** Settings → Appearance. Every change applies right away (uiStore → UiSync → <html> attributes). */
export function AppearanceSection() {
  const hydrated = useUiStore((s) => s.hydrated);
  const accent = useUiStore((s) => s.accentIntensity);
  const density = useUiStore((s) => s.density);
  const setAccent = useUiStore((s) => s.setAccentIntensity);
  const setDensity = useUiStore((s) => s.setDensity);

  return (
    <div className="flex flex-col gap-6">
      <SettingGroup>
        <SettingRow label={text.themeLabel} help={text.themeHelp}>
          <ThemeSwitcher variant="full" />
        </SettingRow>
        <SettingRow label={text.accentLabel} help={text.accentHelp}>
          <SegmentedControl
            label={text.accentGroupLabel}
            options={ACCENT_OPTIONS}
            value={hydrated ? accent : undefined}
            onChange={setAccent}
          />
        </SettingRow>
        <SettingRow label={text.densityLabel} help={text.densityHelp}>
          <SegmentedControl
            label={text.densityGroupLabel}
            options={DENSITY_OPTIONS}
            value={hydrated ? density : undefined}
            onChange={setDensity}
          />
        </SettingRow>
        <SettingRow label={text.previewLabel} stacked>
          <Preview />
        </SettingRow>
        <SettingRow label={text.reset} help={text.resetHelp}>
          <Button
            size="sm"
            onClick={() => {
              useUiStore.getState().resetAppearance();
              toast({ title: text.resetDone });
            }}
          >
            {text.resetAction}
          </Button>
        </SettingRow>
      </SettingGroup>
    </div>
  );
}

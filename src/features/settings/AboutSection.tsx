import { APP_SETTINGS_TEXT, APP_VERSION, BUILT_WITH } from '@config/app_settings_config';
import { SITE_NAME } from '@config/site_metadata';
import { SettingGroup } from './SettingRow';

const text = APP_SETTINGS_TEXT.about;

/** Settings → About. */
export function AboutSection() {
  const mode = text.modes[process.env.NODE_ENV] ?? process.env.NODE_ENV;
  const rows: [string, string][] = [
    [text.versionLabel, APP_VERSION],
    [text.modeLabel, mode],
    [text.dataLabel, text.dataValue],
    [text.builtWithLabel, BUILT_WITH.join(', ')],
  ];

  return (
    <SettingGroup>
      <div>
        <p className="font-display text-lg font-semibold tracking-tight text-fg">{SITE_NAME}</p>
        <p className="mt-1 max-w-prose text-sm text-fg-muted">{text.description}</p>
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-8 gap-y-2 border-t border-line pt-4 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-fg-muted">{label}</dt>
            <dd className="text-fg tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </SettingGroup>
  );
}

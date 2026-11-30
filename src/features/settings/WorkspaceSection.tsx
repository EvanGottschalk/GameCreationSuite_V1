'use client';

import { Pencil, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { APP_SETTINGS_TEXT } from '@config/app_settings_config';
import { BUILT_IN_PRESETS, PRESET_TOAST_TEXT, WORKSPACE_TEXT } from '@config/panel_config';
import { ROUTES } from '@config/routes_config';
import { buttonClasses } from '@/components/ui/Button';
import { SelectField } from '@/components/ui/Field';
import { IconButton } from '@/components/ui/IconButton';
import { toast } from '@/stores/toastStore';
import { useLayoutStore } from '@/features/workspace/layoutStore';
import { PresetDialogs, type PresetDialog } from '@/features/workspace/PresetDialogs';
import { Pill, SettingGroup } from './SettingRow';

const text = APP_SETTINGS_TEXT.workspace;

interface RowProps {
  name: string;
  description?: string;
  isDefault: boolean;
  inUse: boolean;
  actions?: ReactNode;
}

function PresetRow({ name, description, isDefault, inUse, actions }: RowProps) {
  return (
    <li className="flex items-center gap-3 border-t border-line py-2.5 first:border-t-0 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 text-sm text-fg">
          <span className="font-medium">{name}</span>
          {isDefault && <Pill tone="accent">{text.defaultBadge}</Pill>}
          {inUse && <Pill tone="signal">{text.inUseBadge}</Pill>}
        </p>
        {description && <p className="mt-0.5 truncate text-sm text-fg-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-1">{actions}</div>}
    </li>
  );
}

/** Settings → Workspace: default layout, and renaming or deleting saved layouts. */
export function WorkspaceSection() {
  const hydrated = useLayoutStore((s) => s.hydrated);
  const defaultPresetId = useLayoutStore((s) => s.defaultPresetId);
  const activePresetId = useLayoutStore((s) => s.activePresetId);
  const userPresets = useLayoutStore((s) => s.userPresets);
  const [dialog, setDialog] = useState<PresetDialog>(null);

  if (!hydrated) return null;

  const setDefault = (id: string, name: string) => {
    useLayoutStore.getState().setDefaultPreset(id);
    toast({ title: PRESET_TOAST_TEXT.defaultSet, body: name });
  };

  const options = [
    ...BUILT_IN_PRESETS.map((p) => ({ value: p.id, label: p.name })),
    ...userPresets.map((p) => ({ value: p.id, label: p.name })),
  ];

  return (
    <div className="flex flex-col gap-6">
      <SettingGroup>
        <SelectField
          label={text.defaultLabel}
          help={text.defaultHelp}
          value={defaultPresetId}
          options={options}
          className="sm:max-w-xs"
          onChange={(e) => {
            const option = options.find((o) => o.value === e.target.value);
            if (option) setDefault(option.value, option.label);
          }}
        />
      </SettingGroup>

      <SettingGroup
        title={text.presetsHeading}
        help={text.presetsHelp}
        actions={
          <Link href={ROUTES.workspace} className={buttonClasses('secondary', 'sm')}>
            {text.openWorkspace}
          </Link>
        }
      >
        <div className="flex flex-col gap-2">
          <h4 className="text-xs font-medium text-fg-muted">{WORKSPACE_TEXT.userGroup}</h4>
          {userPresets.length === 0 ? (
            <p className="text-sm text-fg-faint">{text.noUserPresets}</p>
          ) : (
            <ul aria-label={WORKSPACE_TEXT.userGroup}>
              {userPresets.map((p) => (
                <PresetRow
                  key={p.id}
                  name={p.name}
                  isDefault={p.id === defaultPresetId}
                  inUse={p.id === activePresetId}
                  actions={
                    <>
                      <IconButton
                        label={text.rename(p.name)}
                        icon={<Pencil size={15} aria-hidden />}
                        onClick={() => setDialog({ kind: 'rename', id: p.id })}
                      />
                      <IconButton
                        label={text.delete(p.name)}
                        icon={<Trash2 size={15} aria-hidden />}
                        onClick={() => setDialog({ kind: 'delete', id: p.id })}
                      />
                    </>
                  }
                />
              ))}
            </ul>
          )}
        </div>
        <div className="flex flex-col gap-2 border-t border-line pt-4">
          <h4 className="text-xs font-medium text-fg-muted">{WORKSPACE_TEXT.builtInGroup}</h4>
          <ul aria-label={WORKSPACE_TEXT.builtInGroup}>
            {BUILT_IN_PRESETS.map((p) => (
              <PresetRow
                key={p.id}
                name={p.name}
                description={p.description}
                isDefault={p.id === defaultPresetId}
                inUse={p.id === activePresetId}
              />
            ))}
          </ul>
        </div>
      </SettingGroup>

      <PresetDialogs dialog={dialog} onClose={() => setDialog(null)} />
    </div>
  );
}

'use client';

import { useRouter } from 'next/navigation';
import { WORKSPACE_SETTINGS_SECTION } from '@config/app_settings_config';
import { settingsRoute } from '@config/routes_config';
import {
  BUILT_IN_PRESETS,
  PANEL_IDS,
  PANELS,
  PRESET_TOAST_TEXT,
  WORKSPACE_TEXT,
} from '@config/panel_config';
import { Menu, type MenuEntry } from '@/components/ui/Menu';
import { toast } from '@/stores/toastStore';
import { findBuiltInPreset } from './presets';
import { useLayoutStore } from './layoutStore';
import { PANEL_ICONS } from './panelIcons';
import type { PresetDialog } from './PresetDialogs';
import type { DockController } from './useDockController';

const text = WORKSPACE_TEXT;

export interface WorkspaceToolbarProps {
  dock: DockController;
  openDialog: (dialog: PresetDialog) => void;
}

/** The Workspace's Layout and Window menus (Adobe-style). */
export function WorkspaceToolbar({ dock, openDialog }: WorkspaceToolbarProps) {
  const router = useRouter();
  const activePresetId = useLayoutStore((s) => s.activePresetId);
  const defaultPresetId = useLayoutStore((s) => s.defaultPresetId);
  const modified = useLayoutStore((s) => s.modified);
  const userPresets = useLayoutStore((s) => s.userPresets);

  const activeUser = userPresets.find((p) => p.id === activePresetId);
  const activeName = activeUser?.name ?? findBuiltInPreset(activePresetId)?.name ?? '';

  const presetEntry = (id: string, name: string, description?: string): MenuEntry => ({
    kind: 'item',
    id: `preset-${id}`,
    label: name,
    description,
    role: 'radio',
    checked: id === activePresetId,
    badge: id === defaultPresetId ? text.defaultBadge : undefined,
    onSelect: () => dock.loadPreset(id),
  });

  const layoutEntries: MenuEntry[] = [
    { kind: 'heading', id: 'h-built-in', label: text.builtInGroup },
    ...BUILT_IN_PRESETS.map((p) => presetEntry(p.id, p.name, p.description)),
    ...(userPresets.length
      ? [
          { kind: 'heading', id: 'h-user', label: text.userGroup } as const,
          ...userPresets.map((p) => presetEntry(p.id, p.name)),
        ]
      : []),
    { kind: 'separator', id: 'sep-1' },
    {
      kind: 'item',
      id: 'save-as',
      label: text.saveAs,
      onSelect: () => openDialog({ kind: 'save' }),
    },
    ...(activeUser
      ? ([
          {
            kind: 'item',
            id: 'update',
            label: text.update,
            disabled: !modified,
            onSelect: () => {
              const layout = dock.snapshot();
              if (!layout) return;
              useLayoutStore.getState().updateUserPreset(activeUser.id, layout);
              toast({ title: PRESET_TOAST_TEXT.updated, body: activeUser.name, tone: 'success' });
            },
          },
          {
            kind: 'item',
            id: 'rename',
            label: text.rename,
            onSelect: () => openDialog({ kind: 'rename', id: activeUser.id }),
          },
          {
            kind: 'item',
            id: 'delete',
            label: text.delete,
            onSelect: () => openDialog({ kind: 'delete', id: activeUser.id }),
          },
        ] satisfies MenuEntry[])
      : []),
    { kind: 'separator', id: 'sep-2' },
    {
      kind: 'item',
      id: 'set-default',
      label: text.setDefault,
      disabled: activePresetId === defaultPresetId,
      onSelect: () => {
        useLayoutStore.getState().setDefaultPreset(activePresetId);
        toast({ title: PRESET_TOAST_TEXT.defaultSet, body: activeName });
      },
    },
    {
      kind: 'item',
      id: 'reset',
      label: text.reset,
      disabled: !modified,
      onSelect: dock.resetLayout,
    },
    { kind: 'separator', id: 'sep-3' },
    {
      kind: 'item',
      id: 'manage',
      label: text.manage,
      onSelect: () => router.push(settingsRoute(WORKSPACE_SETTINGS_SECTION)),
    },
  ];

  const windowEntries: MenuEntry[] = PANEL_IDS.map((id) => {
    const Icon = PANEL_ICONS[PANELS[id].icon];
    return {
      kind: 'item',
      id: `panel-${id}`,
      label: PANELS[id].title,
      icon: <Icon size={15} aria-hidden />,
      role: 'checkbox',
      checked: dock.openPanels.has(id),
      onSelect: () => dock.togglePanel(id),
    };
  });

  return (
    <div role="group" aria-label={text.toolbarLabel} className="flex items-center gap-1">
      <Menu
        label={text.layoutMenu}
        align="end"
        entries={layoutEntries}
        trigger={
          <span className="flex items-baseline gap-1.5">
            <span className="text-fg-muted">{text.layoutMenuCurrent}</span>
            <span className="text-fg">{activeName}</span>
            {modified && <span className="text-xs text-fg-faint">{text.layoutModified}</span>}
          </span>
        }
      />
      <Menu
        label={text.windowMenuHint}
        align="end"
        entries={windowEntries}
        trigger={text.windowMenu}
      />
    </div>
  );
}

'use client';

import { useEffect, useId, useState } from 'react';
import {
  APP_SETTINGS_TEXT,
  LOCAL_STORAGE_BUDGET_BYTES,
  STORAGE_WARNING_RATIO,
  type StorageAreaId,
} from '@config/app_settings_config';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { cn } from '@/lib/cn';
import { useAssetStore } from '@/features/assets/assetStore';
import { useProjectStore } from '@/features/projects/projectStore';
import { useLayoutStore } from '@/features/workspace/layoutStore';
import { useAppSettingsStore } from '@/stores/appSettingsStore';
import { toast } from '@/stores/toastStore';
import { useUiStore } from '@/stores/uiStore';
import { SettingGroup, SettingRow } from './SettingRow';
import { formatBytes, measureStorage, type StorageUsage } from './storageUsage';

const text = APP_SETTINGS_TEXT.storage;

type Confirm = 'layouts' | 'settings' | null;

/** Re-measures whenever any persisted store changes. */
function useStorageUsage(): StorageUsage | null {
  const [usage, setUsage] = useState<StorageUsage | null>(null);
  const projects = useProjectStore((s) => s.projects);
  const layouts = useLayoutStore((s) => s.userPresets);
  const currentLayout = useLayoutStore((s) => s.currentLayout);
  const ui = useUiStore((s) => s.accentIntensity + s.density + s.themePreference);
  const models = useAppSettingsStore((s) => s.defaultModels);
  const assets = useAssetStore((s) => s.assets);

  useEffect(() => {
    // Persist middleware and the repositories write synchronously, so storage is current here.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUsage(measureStorage(localStorage));
  }, [projects, layouts, currentLayout, ui, models, assets]);

  return usage;
}

/** Settings → Storage: what this browser holds, and resets for layouts and settings. */
export function StorageSection() {
  const usage = useStorageUsage();
  const projectCount = useProjectStore((s) => s.projects.length);
  const layoutCount = useLayoutStore((s) => s.userPresets.length);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const usageLabelId = useId();
  const assets = useAssetStore((s) => s.assets);
  // Files shared by duplicated projects are counted once.
  const fileBytes = [
    ...new Map(assets.flatMap((a) => (a.file ? [[a.file.key, a.file.size]] : []))).values(),
  ].reduce((sum, n) => sum + n, 0);

  const counts: Record<StorageAreaId, number> = {
    projects: projectCount,
    layouts: layoutCount,
    settings: 0,
  };
  const ratio = usage ? Math.min(1, usage.totalBytes / LOCAL_STORAGE_BUDGET_BYTES) : 0;
  const usedLabel = usage
    ? text.usageOf(formatBytes(usage.totalBytes), formatBytes(LOCAL_STORAGE_BUDGET_BYTES))
    : '';

  return (
    <div className="flex flex-col gap-6">
      <SettingGroup help={text.intro}>
        <div className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-4">
            <p id={usageLabelId} className="text-sm font-medium text-fg">
              {text.usageLabel}
            </p>
            <p className="text-sm text-fg-muted tabular-nums">{usedLabel}</p>
          </div>
          <div
            role="meter"
            aria-labelledby={usageLabelId}
            aria-valuemin={0}
            aria-valuemax={LOCAL_STORAGE_BUDGET_BYTES}
            aria-valuenow={usage?.totalBytes ?? 0}
            aria-valuetext={usedLabel}
            className="h-1.5 overflow-hidden rounded-full bg-surface-sunken"
          >
            <div
              className={cn(
                'h-full rounded-full',
                ratio > STORAGE_WARNING_RATIO ? 'bg-warning' : 'bg-accent',
              )}
              // Width is data, not a design value: the share of the budget in use.
              style={{ width: `${Math.max(ratio * 100, usage?.totalBytes ? 1 : 0)}%` }}
            />
          </div>
        </div>
        {usage && (
          <ul className="flex flex-col">
            {usage.areas.map((area) => (
              <li
                key={area.id}
                className="flex items-baseline justify-between gap-4 border-t border-line py-2.5 last:pb-0"
              >
                <span className="min-w-0">
                  <span className="text-sm text-fg">{area.label}</span>
                  <span className="ml-2 text-sm text-fg-muted">
                    {text.areaCount[area.id](counts[area.id])}
                  </span>
                </span>
                <span className="text-sm text-fg-muted tabular-nums">
                  {formatBytes(area.bytes)}
                </span>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-col gap-1 border-t border-line pt-3">
          <p className="flex items-baseline justify-between gap-4 text-sm">
            <span className="text-fg">{text.filesLabel}</span>
            <span className="text-fg-muted tabular-nums">{formatBytes(fileBytes)}</span>
          </p>
          <p className="text-xs text-fg-muted">{text.filesHelp}</p>
        </div>
      </SettingGroup>

      <SettingGroup title={text.resetHeading}>
        <SettingRow label={text.resetLayouts} help={text.resetLayoutsHelp}>
          <Button variant="danger" size="sm" onClick={() => setConfirm('layouts')}>
            {text.resetLayoutsConfirm}
          </Button>
        </SettingRow>
        <SettingRow label={text.resetSettings} help={text.resetSettingsHelp}>
          <Button variant="danger" size="sm" onClick={() => setConfirm('settings')}>
            {text.resetSettingsConfirm}
          </Button>
        </SettingRow>
      </SettingGroup>

      <Modal
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        title={confirm === 'layouts' ? text.resetLayoutsTitle : text.resetSettingsTitle}
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirm(null)}>
              {text.cancel}
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (confirm === 'layouts') {
                  useLayoutStore.getState().resetAll();
                  toast({ title: text.resetLayoutsDone });
                } else {
                  useUiStore.getState().resetAppearance();
                  useAppSettingsStore.getState().reset();
                  toast({ title: text.resetSettingsDone });
                }
                setConfirm(null);
              }}
            >
              {confirm === 'layouts' ? text.resetLayoutsConfirm : text.resetSettingsConfirm}
            </Button>
          </>
        }
      >
        <p>{confirm === 'layouts' ? text.resetLayoutsBody : text.resetSettingsBody}</p>
      </Modal>
    </div>
  );
}

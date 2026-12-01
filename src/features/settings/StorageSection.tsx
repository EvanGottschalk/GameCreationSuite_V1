'use client';

import { useEffect, useId, useState } from 'react';
import {
  APP_SETTINGS_TEXT,
  STORAGE_STATUS_ROUTE,
  STORAGE_WARNING_RATIO,
} from '@config/app_settings_config';
import { USAGE_LABELS } from '@config/data_config';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { cn } from '@/lib/cn';
import { apiJson } from '@/lib/data/apiClient';
import { useAssetStore } from '@/features/assets/assetStore';
import { useProjectStore } from '@/features/projects/projectStore';
import { useLayoutStore } from '@/features/workspace/layoutStore';
import { useAppSettingsStore } from '@/stores/appSettingsStore';
import { toast } from '@/stores/toastStore';
import { useUiStore } from '@/stores/uiStore';
import { SettingGroup, SettingRow } from './SettingRow';
import { formatBytes, usageRows, type StorageStatus, type UsageRow } from './storageUsage';

const text = APP_SETTINGS_TEXT.storage;

type Confirm = 'layouts' | 'settings' | null;

/** Reads GET /api/storage once per visit to the section. */
function useStorageStatus(): StorageStatus | 'failed' | null {
  const [status, setStatus] = useState<StorageStatus | 'failed' | null>(null);
  useEffect(() => {
    let live = true;
    apiJson<StorageStatus>(STORAGE_STATUS_ROUTE)
      .then((s) => live && setStatus(s))
      .catch(() => live && setStatus('failed'));
    return () => {
      live = false;
    };
  }, []);
  return status;
}

function SavedRow({ label, detail, size }: { label: string; detail: string; size?: string }) {
  return (
    <li className="flex items-baseline justify-between gap-4 border-t border-line py-2.5 first:border-t-0 first:pt-0 last:pb-0">
      <span className="min-w-0">
        <span className="text-sm text-fg">{label}</span>
        <span className="ml-2 text-sm text-fg-muted">{detail}</span>
      </span>
      {size && <span className="text-sm text-fg-muted tabular-nums">{size}</span>}
    </li>
  );
}

function UsageMeter({ row }: { row: UsageRow }) {
  const labelId = useId();
  const valueText = text.usageOf(row.used, row.limit);
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-4">
        <p id={labelId} className="text-sm text-fg first-letter:uppercase">
          {USAGE_LABELS[row.kind]}
        </p>
        <p className="text-sm text-fg-muted tabular-nums">{valueText}</p>
      </div>
      <div
        role="meter"
        aria-labelledby={labelId}
        aria-valuemin={0}
        aria-valuemax={row.limit}
        aria-valuenow={row.used}
        aria-valuetext={valueText}
        className="h-1.5 overflow-hidden rounded-full bg-surface-sunken"
      >
        <div
          className={cn(
            'h-full rounded-full',
            row.ratio > STORAGE_WARNING_RATIO ? 'bg-warning' : 'bg-accent',
          )}
          // Width is data, not a design value: the share of today's limit in use.
          style={{ width: `${Math.max(row.ratio * 100, row.used ? 1 : 0)}%` }}
        />
      </div>
    </div>
  );
}

/** Settings → Storage: what's saved in the database, today's usage, and resets. */
export function StorageSection() {
  const status = useStorageStatus();
  const projects = useProjectStore((s) => s.projects);
  const layoutCount = useLayoutStore((s) => s.userPresets.length);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const assets = useAssetStore((s) => s.assets);
  // Files shared by duplicated projects are counted once.
  const fileBytes = [
    ...new Map(assets.flatMap((a) => (a.file ? [[a.file.key, a.file.size]] : []))).values(),
  ].reduce((sum, n) => sum + n, 0);
  const archived = projects.filter((p) => p.archived).length;
  const loaded = status && status !== 'failed' ? status : null;

  return (
    <div className="flex flex-col gap-6">
      <SettingGroup title={text.savedHeading} help={text.intro}>
        <ul className="flex flex-col">
          <SavedRow
            label={text.projectsLabel}
            detail={text.projectsCount(projects.length - archived, archived)}
          />
          <SavedRow label={text.assetsLabel} detail={text.assetsCount(assets.length)} />
          <SavedRow label={text.layoutsLabel} detail={text.layoutsCount(layoutCount)} />
          <SavedRow
            label={text.stateLabel}
            detail=""
            size={loaded ? formatBytes(loaded.documentBytes) : undefined}
          />
          <SavedRow
            label={text.filesLabel}
            detail={loaded ? text.filesWhere[loaded.fileStorage] : ''}
            size={formatBytes(fileBytes)}
          />
        </ul>
      </SettingGroup>

      <SettingGroup title={text.usageHeading} help={text.usageHelp}>
        {status === null && <p className="text-sm text-fg-muted">{text.loading}</p>}
        {status === 'failed' && <p className="text-sm text-danger">{text.statusFailed}</p>}
        {loaded && (
          <div className="flex flex-col gap-4">
            {usageRows(loaded).map((row) => (
              <UsageMeter key={row.kind} row={row} />
            ))}
          </div>
        )}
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

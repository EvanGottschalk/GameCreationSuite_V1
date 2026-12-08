'use client';

import { CircleAlert, CircleCheck, CircleX, Download, Globe, Smartphone } from 'lucide-react';
import { useEffect, useId, useMemo, useState, type ReactNode } from 'react';
import {
  CHECKLIST_TEXT,
  EXPORT_LIMITS,
  EXPORT_TARGET_IDS,
  EXPORT_TARGET_LABELS,
  EXPORT_TEXT as text,
  EXPORT_TOAST_TEXT,
  HEX_COLOR_PATTERN,
} from '@config/export_config';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { SelectField, TextField } from '@/components/ui/Field';
import { Pill } from '@/components/ui/Pill';
import { useAssetStore } from '@/features/assets/assetStore';
import { AssetThumb } from '@/features/assets/AssetThumb';
import { useProjectAssets } from '@/features/assets/hooks';
import { templateIdFor } from '@/game/registry';
import { storeChecklist, worstStatus, type CheckStatus } from '@/lib/export/checklist';
import { resolveExportSettings } from '@/lib/export/settings';
import type { ExportSettings, Project } from '@/lib/schemas/project';
import { toast } from '@/stores/toastStore';
import { runExport } from './runExport';

const STATUS_ICON: Record<CheckStatus, ReactNode> = {
  pass: <CircleCheck size={16} className="shrink-0 text-signal" aria-hidden />,
  warn: <CircleAlert size={16} className="shrink-0 text-warning" aria-hidden />,
  fail: <CircleX size={16} className="shrink-0 text-danger" aria-hidden />,
};
const STATUS_TONE: Record<CheckStatus, 'signal' | 'warning' | 'neutral'> = {
  pass: 'signal',
  warn: 'warning',
  fail: 'neutral',
};

function Heading({ children }: { children: ReactNode }) {
  return <h3 className="font-display text-sm font-semibold text-fg">{children}</h3>;
}

/**
 * Project Settings → Export: targets, app details, icon and splash, privacy policy, the store
 * checklist per target, and the downloads. Works on the unsaved draft, so the checklist follows
 * every edit; `onChange` stores only what the user set (defaults stay live).
 */
export function ExportSection({
  project,
  onChange,
}: {
  /** The project with the page's unsaved changes. */
  project: Project;
  onChange: (own: Partial<ExportSettings>) => void;
}) {
  const own = project.settings.export;
  const settings = resolveExportSettings(project);
  const set = (patch: Partial<ExportSettings>) => onChange({ ...own, ...patch });
  const assets = useProjectAssets(project.id);
  const [busy, setBusy] = useState<'web' | 'native' | null>(null);
  const colorId = useId();

  useEffect(() => {
    useAssetStore.getState().ensureLoaded();
  }, []);

  const images = useMemo(() => assets.filter((a) => a.kind === 'image' && a.file), [assets]);
  const imageOptions = [
    { value: '', label: text.noImage },
    ...images.map((a) => ({ value: a.id, label: a.name })),
  ];
  const checklist = storeChecklist(settings, assets);
  const hasTemplate = !!templateIdFor(project.gameType);
  const native = settings.targets.includes('ios') || settings.targets.includes('android');

  const download = async (kind: 'web' | 'native') => {
    setBusy(kind);
    try {
      const name = await runExport({ kind, project, settings, assets });
      toast({ title: EXPORT_TOAST_TEXT.downloaded, body: name });
    } catch (error) {
      toast({ title: EXPORT_TOAST_TEXT.failed, body: (error as Error).message, tone: 'danger' });
    } finally {
      setBusy(null);
    }
  };

  const picker = (key: 'iconAssetId' | 'splashAssetId', label: string, help: string) => {
    const picked = images.find((a) => a.id === settings[key]);
    return (
      <div className="flex items-end gap-3">
        <div className="min-w-0 flex-1">
          <SelectField
            label={label}
            help={help}
            value={settings[key] ?? ''}
            options={imageOptions}
            onChange={(e) => set({ [key]: e.target.value || null })}
          />
        </div>
        <div className="mb-6 size-14 shrink-0 overflow-hidden rounded-tile border border-line bg-surface-sunken">
          {picked && <AssetThumb asset={picked} className="size-full" />}
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-6" data-export>
      <p className="text-sm text-fg-muted">{text.intro}</p>

      <section className="flex flex-col gap-2">
        <Heading>{text.targetsHeading}</Heading>
        <p className="text-sm text-fg-muted">{text.targetsHelp}</p>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {EXPORT_TARGET_IDS.map((id) => (
            <Checkbox
              key={id}
              label={EXPORT_TARGET_LABELS[id]}
              checked={settings.targets.includes(id)}
              onChange={(e) =>
                set({
                  targets: EXPORT_TARGET_IDS.filter((t) =>
                    t === id ? e.target.checked : settings.targets.includes(t),
                  ),
                })
              }
            />
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <Heading>{text.identityHeading}</Heading>
        <TextField
          label={text.appNameLabel}
          help={text.appNameHelp(EXPORT_LIMITS.appNameMax)}
          value={settings.appName}
          maxLength={EXPORT_LIMITS.appNameMax}
          onChange={(e) => set({ appName: e.target.value })}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          {settings.targets.includes('ios') && (
            <TextField
              label={text.bundleIdLabel}
              help={text.idHelp}
              value={settings.bundleId}
              spellCheck={false}
              onChange={(e) => set({ bundleId: e.target.value.trim() })}
            />
          )}
          {settings.targets.includes('android') && (
            <TextField
              label={text.appIdLabel}
              help={text.idHelp}
              value={settings.applicationId}
              spellCheck={false}
              onChange={(e) => set({ applicationId: e.target.value.trim() })}
            />
          )}
          <TextField
            label={text.versionLabel}
            help={text.versionHelp}
            value={settings.version}
            onChange={(e) => set({ version: e.target.value.trim() })}
          />
          <TextField
            label={text.buildLabel}
            help={text.buildHelp}
            type="number"
            min={1}
            value={settings.buildNumber}
            onChange={(e) =>
              set({
                buildNumber: Math.min(
                  EXPORT_LIMITS.buildNumberMax,
                  Math.max(0, Math.floor(Number(e.target.value) || 0)),
                ),
              })
            }
          />
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <Heading>{text.looksHeading}</Heading>
        {picker('iconAssetId', text.iconLabel, text.iconHelp)}
        {native && picker('splashAssetId', text.splashLabel, text.splashHelp)}
        <div className="flex flex-col gap-1.5">
          <label htmlFor={colorId} className="text-sm font-medium text-fg">
            {text.colorLabel}
          </label>
          <span className="flex items-center gap-3">
            <input
              id={colorId}
              type="color"
              aria-describedby={`${colorId}-help`}
              value={settings.backgroundColor}
              onChange={(e) =>
                HEX_COLOR_PATTERN.test(e.target.value) && set({ backgroundColor: e.target.value })
              }
              className="h-9 w-14 shrink-0 cursor-pointer rounded-control border border-line bg-surface"
            />
            <span className="font-mono text-sm text-fg-muted">{settings.backgroundColor}</span>
          </span>
          <span id={`${colorId}-help`} className="text-xs text-fg-muted">
            {text.colorHelp}
          </span>
        </div>
        {native && (
          <TextField
            label={text.privacyLabel}
            help={text.privacyHelp}
            placeholder={text.privacyPlaceholder}
            type="url"
            value={settings.privacyPolicyUrl}
            maxLength={EXPORT_LIMITS.urlMax}
            onChange={(e) => set({ privacyPolicyUrl: e.target.value.trim() })}
          />
        )}
      </section>

      <section className="flex flex-col gap-3" aria-label={text.checklistHeading}>
        <Heading>{text.checklistHeading}</Heading>
        <div className="grid gap-3 md:grid-cols-2">
          {EXPORT_TARGET_IDS.flatMap((id) => {
            const items = checklist[id];
            if (!items) return [];
            const worst = worstStatus(items);
            return [
              <article
                key={id}
                data-target={id}
                data-status={worst}
                className="flex flex-col gap-2 rounded-tile border border-line bg-surface p-4"
              >
                <header className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-medium text-fg">{EXPORT_TARGET_LABELS[id]}</h4>
                  <Pill tone={STATUS_TONE[worst]}>{CHECKLIST_TEXT.status[worst]}</Pill>
                </header>
                <ul className="flex flex-col gap-2">
                  {items.map((i) => (
                    <li key={i.id} data-check={i.id} data-status={i.status} className="flex gap-2">
                      {STATUS_ICON[i.status]}
                      <div className="min-w-0 text-sm">
                        <p className="text-fg">
                          {i.label}
                          <span className="sr-only">: {CHECKLIST_TEXT.status[i.status]}</span>
                        </p>
                        {i.detail && <p className="text-xs text-fg-muted">{i.detail}</p>}
                      </div>
                    </li>
                  ))}
                </ul>
              </article>,
            ];
          })}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <Heading>{text.downloadsHeading}</Heading>
        {!hasTemplate && <p className="text-sm text-warning">{text.noTemplate}</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          {settings.targets.includes('web') && (
            <div className="flex flex-col gap-2">
              <Button
                variant="primary"
                icon={<Globe size={16} aria-hidden />}
                disabled={!hasTemplate || !!busy}
                onClick={() => void download('web')}
              >
                {busy === 'web' ? text.building : text.downloadWeb}
              </Button>
              <p className="text-xs text-fg-muted">{text.downloadWebHelp}</p>
            </div>
          )}
          {native && (
            <div className="flex flex-col gap-2">
              <Button
                variant="primary"
                icon={<Smartphone size={16} aria-hidden />}
                disabled={!hasTemplate || !!busy}
                onClick={() => void download('native')}
              >
                {busy === 'native' ? text.building : text.downloadNative}
              </Button>
              <p className="text-xs text-fg-muted">{text.downloadNativeHelp}</p>
            </div>
          )}
        </div>
        <p className="flex items-center gap-1.5 text-xs text-fg-faint">
          <Download size={12} aria-hidden />
          {text.unsavedNote}
        </p>
        <p className="text-xs text-fg-faint">{text.later}</p>
      </section>
    </div>
  );
}

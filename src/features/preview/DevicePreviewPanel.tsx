'use client';

import { Camera, ExternalLink, Gamepad2, RefreshCw, RotateCcw } from 'lucide-react';
import { useRef, useState } from 'react';
import { EXPORT_TEXT, EXPORT_TOAST_TEXT } from '@config/export_config';
import { captureStoreScreenshots } from '@/features/export/captureScreenshots';
import { resolveExportSettings } from '@/lib/export/settings';
import { toast } from '@/stores/toastStore';
import {
  DESKTOP_PRESETS,
  DESKTOP_TITLEBAR,
  DEVICE_PREVIEW_TEXT,
  PHONE_PRESETS,
  PREVIEW_VIEW_IDS,
  playRoute,
  type PreviewViewId,
} from '@config/game_config';
import { PLATFORM_FOCUS_DEFAULTS } from '@config/game_platform_config';
import { IconButton } from '@/components/ui/IconButton';
import { InlineSelect } from '@/components/ui/InlineSelect';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { PanelEmpty, PanelShell } from '@/features/assets/PanelShell';
import { useManifestSyncStore } from '@/features/play/manifestSync';
import { useWorkspaceProject } from '@/features/workspace/WorkspaceProjectContext';
import { templateIdFor } from '@/game/registry';
import { DesktopFrame, PhoneFrame, phoneSize } from './DeviceFrames';
import { resolveChoices, useDevicePreviewStore } from './devicePreviewStore';
import { ScaledFrame } from './ScaledFrame';

const text = DEVICE_PREVIEW_TEXT;
const VIEW_OPTIONS = PREVIEW_VIEW_IDS.map((id) => ({ value: id, label: text.views[id] }));
const PHONE_OPTIONS = PHONE_PRESETS.map((p) => ({ value: p.id, label: p.label }));
const DESKTOP_OPTIONS = DESKTOP_PRESETS.map((p) => ({ value: p.id, label: p.label }));

/**
 * The Device Preview: the project's game in an on-screen phone and an on-screen desktop window,
 * side by side or one at a time. Each runs /play/<projectId> with its own UI profile and reloads
 * by itself when the project's assets change.
 */
export function DevicePreviewPanel() {
  const project = useWorkspaceProject();
  const stored = useDevicePreviewStore((s) => s.byProject[project.id]);
  const choices = resolveChoices(stored);
  const set = (patch: Parameters<ReturnType<typeof useDevicePreviewStore.getState>['set']>[1]) =>
    useDevicePreviewStore.getState().set(project.id, patch);
  const sync = useManifestSyncStore((s) => s.byProject[project.id]);
  const [reloadKey, setReloadKey] = useState(0);
  // Frames load once the game has been built; later builds reload inside the game.
  const built = useManifestSyncStore((s) => !!s.built[project.id]);

  const phone = PHONE_PRESETS.find((p) => p.id === choices.phoneId)!;
  const desktop = DESKTOP_PRESETS.find((p) => p.id === choices.desktopId)!;
  const src = playRoute(project.id);
  const order = PLATFORM_FOCUS_DEFAULTS[project.platformFocus].previewOrder;
  const shown = order.filter((d) => choices.view === 'both' || choices.view === d);
  const phoneDims = phoneSize(phone, choices.landscape).outer;

  const bodyRef = useRef<HTMLDivElement>(null);
  const [capturing, setCapturing] = useState(false);
  const capture = async () => {
    const frame = bodyRef.current?.querySelector<HTMLIFrameElement>('iframe[data-device="phone"]');
    if (!frame) return;
    setCapturing(true);
    try {
      const saved = await captureStoreScreenshots({
        frame,
        projectId: project.id,
        landscape: choices.landscape,
        background: resolveExportSettings(project).backgroundColor,
      });
      toast({ title: EXPORT_TOAST_TEXT.captured(saved.length), body: saved[0]?.name });
    } catch (error) {
      toast({
        title: EXPORT_TOAST_TEXT.captureFailed,
        body: (error as Error).message,
        tone: 'danger',
      });
    } finally {
      setCapturing(false);
    }
  };

  const toolbar = (
    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
      <SegmentedControl
        label={text.viewLabel}
        size="sm"
        options={VIEW_OPTIONS}
        value={choices.view}
        onChange={(view: PreviewViewId) => set({ view })}
      />
      {shown.includes('phone') && (
        <>
          <InlineSelect
            label={text.phoneLabel}
            value={choices.phoneId}
            options={PHONE_OPTIONS}
            onChange={(e) => set({ phoneId: e.target.value })}
            className="max-w-48"
          />
          <IconButton
            label={text.rotate}
            icon={<RotateCcw size={15} aria-hidden />}
            aria-pressed={choices.landscape}
            active={choices.landscape}
            onClick={() => set({ landscape: !choices.landscape })}
          />
        </>
      )}
      {shown.includes('desktop') && (
        <InlineSelect
          label={text.desktopLabel}
          value={choices.desktopId}
          options={DESKTOP_OPTIONS}
          onChange={(e) => set({ desktopId: e.target.value })}
          className="max-w-36"
        />
      )}
      <span className="ml-auto flex items-center gap-1">
        {built && shown.includes('phone') && (
          <IconButton
            label={capturing ? EXPORT_TEXT.capturing : EXPORT_TEXT.capture}
            icon={<Camera size={15} aria-hidden />}
            disabled={capturing}
            onClick={() => void capture()}
          />
        )}
        <IconButton
          label={text.reload}
          icon={<RefreshCw size={15} aria-hidden />}
          onClick={() => setReloadKey((k) => k + 1)}
        />
        <a
          href={src}
          target="_blank"
          rel="noopener"
          aria-label={text.openTab}
          title={text.openTab}
          className="inline-flex size-8 items-center justify-center rounded-control text-fg-muted hover:bg-surface-sunken hover:text-fg"
        >
          <ExternalLink size={15} aria-hidden />
        </a>
      </span>
    </div>
  );

  let body;
  if (!templateIdFor(project.gameType)) {
    body = <PanelEmpty icon={<Gamepad2 size={22} aria-hidden />} body={text.noTemplate} />;
  } else if (!built) {
    body = (
      <PanelEmpty
        icon={<Gamepad2 size={22} aria-hidden />}
        body={sync?.kind === 'failed' ? `${text.buildFailed} ${sync.error}` : text.building}
      />
    );
  } else {
    body = (
      <div
        ref={bodyRef}
        className="@container flex h-full min-h-0 flex-col gap-2 p-2 @2xl:flex-row"
      >
        {shown.map((device) =>
          device === 'phone' ? (
            <ScaledFrame
              key="phone"
              width={phoneDims.width}
              height={phoneDims.height}
              caption={text.phoneCaption(phone.label, choices.landscape)}
            >
              <PhoneFrame
                phone={phone}
                landscape={choices.landscape}
                src={src}
                reloadKey={reloadKey}
              />
            </ScaledFrame>
          ) : (
            <ScaledFrame
              key="desktop"
              width={desktop.width}
              height={desktop.height + DESKTOP_TITLEBAR}
              caption={desktop.label}
            >
              <DesktopFrame
                width={desktop.width}
                height={desktop.height}
                label={desktop.label}
                src={src}
                reloadKey={reloadKey}
              />
            </ScaledFrame>
          ),
        )}
      </div>
    );
  }

  return (
    <PanelShell panel="devicePreview" padded={false} toolbar={toolbar}>
      {body}
    </PanelShell>
  );
}

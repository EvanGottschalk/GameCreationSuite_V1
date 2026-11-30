'use client';

import { ArrowLeft, Eye, Megaphone } from 'lucide-react';
import { useState } from 'react';
import { ASSET_KIND_LABELS, PREVIEW_TEXT } from '@config/assets_config';
import { AD_COMPOSER_TEXT } from '@config/promo_config';
import { Button } from '@/components/ui/Button';
import { AdComposer } from '@/features/promo/AdComposer';
import { fileUrl } from '@/lib/files/fileClient';
import type { Asset } from '@/lib/schemas/asset';
import { useWorkspaceProject } from '@/features/workspace/WorkspaceProjectContext';
import { useAssetStore } from '../assetStore';
import { PanelEmpty, PanelShell } from '../PanelShell';
import { useFocusedId } from '../selectionStore';

function Media({ asset }: { asset: Asset }) {
  const [failed, setFailed] = useState(false);
  if (failed || !asset.file) {
    return <PanelEmpty body={PREVIEW_TEXT.missingFile} />;
  }
  const src = fileUrl(asset.file.key);
  if (asset.kind === 'video') {
    return (
      <video
        key={src}
        src={src}
        controls
        loop
        playsInline
        onError={() => setFailed(true)}
        className="max-h-full max-w-full rounded-control"
      />
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- user files from /api/files
    <img
      key={src}
      src={src}
      alt={asset.name}
      onError={() => setFailed(true)}
      className="max-h-full max-w-full rounded-control object-contain"
    />
  );
}

/** A large view of the asset open in the Workspace (picked in the Library or on the board). */
export function PreviewPanel() {
  const project = useWorkspaceProject();
  const focusedId = useFocusedId(project.id);
  const asset = useAssetStore((s) =>
    focusedId ? s.assets.find((a) => a.id === focusedId && a.projectId === project.id) : undefined,
  );
  // The Ad Composer is open for this image (closes when another asset is picked).
  const [composingId, setComposingId] = useState<string | null>(null);
  const composing = !!asset && asset.kind === 'image' && !!asset.file && composingId === asset.id;

  if (!asset) {
    return (
      <PanelShell panel="preview">
        <PanelEmpty
          icon={<Eye size={22} aria-hidden />}
          title={PREVIEW_TEXT.emptyTitle}
          body={PREVIEW_TEXT.emptyBody}
        />
      </PanelShell>
    );
  }

  return (
    <PanelShell
      panel="preview"
      toolbar={
        <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
          <p className="flex min-w-0 items-baseline gap-2">
            <span className="truncate text-sm font-medium text-fg">{asset.name}</span>
            <span className="shrink-0 text-xs whitespace-nowrap text-fg-muted">
              {composing ? AD_COMPOSER_TEXT.heading : ASSET_KIND_LABELS[asset.kind].one}
            </span>
          </p>
          {asset.kind === 'image' && asset.file && (
            <Button
              size="sm"
              variant={composing ? 'ghost' : 'secondary'}
              icon={
                composing ? (
                  <ArrowLeft size={14} aria-hidden />
                ) : (
                  <Megaphone size={14} aria-hidden />
                )
              }
              aria-pressed={composing}
              onClick={() => setComposingId(composing ? null : asset.id)}
            >
              {composing ? AD_COMPOSER_TEXT.close : AD_COMPOSER_TEXT.open}
            </Button>
          )}
        </div>
      }
    >
      {composing ? (
        <AdComposer asset={asset} project={project} />
      ) : asset.kind === 'text' ? (
        <article className="mx-auto max-w-prose text-sm leading-relaxed whitespace-pre-wrap text-fg">
          {asset.text}
        </article>
      ) : (
        <div className="flex h-full min-h-40 items-center justify-center bg-surface-sunken p-3">
          <Media key={asset.id} asset={asset} />
        </div>
      )}
    </PanelShell>
  );
}

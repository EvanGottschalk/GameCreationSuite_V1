'use client';

import { Sparkles } from 'lucide-react';
import { useId, useMemo } from 'react';
import {
  GENERATION_PANEL_TEXT,
  REFERENCE_BOARD_TEXT,
  selectionSummary,
} from '@config/assets_config';
import { GENERATION_MODE_TEXT, type PresetStep } from '@config/panel_config';
import { Button } from '@/components/ui/Button';
import { countByKind, pickAssets } from '@/features/assets/assetQuery';
import { AssetThumb } from '@/features/assets/AssetThumb';
import { useProjectAssets } from '@/features/assets/hooks';
import { PanelShell } from '@/features/assets/PanelShell';
import { useSelectedIds, useSelectionStore } from '@/features/assets/selectionStore';
import { useWorkspaceProject } from '../WorkspaceProjectContext';

const text = GENERATION_PANEL_TEXT;

/**
 * Phase 5 part of the Generation panel: what the next generation will use (the ticked items).
 * Phase 6 adds the chat, category, output type, model picker, and Generate.
 */
export function GenerationPanel({ params }: { params?: PresetStep['params'] }) {
  const project = useWorkspaceProject();
  const assets = useProjectAssets(project.id);
  const selectedIds = useSelectedIds(project.id);
  const selected = useMemo(() => pickAssets(assets, selectedIds), [assets, selectedIds]);
  const selection = useSelectionStore.getState();
  const headingId = useId();

  return (
    <PanelShell
      panel="generation"
      toolbar={
        <p className="flex items-center gap-2 text-xs text-fg-muted">
          <Sparkles size={14} className="text-accent" aria-hidden />
          {GENERATION_MODE_TEXT[params?.mode ?? 'game']}
        </p>
      }
    >
      <section aria-labelledby={headingId} className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 id={headingId} className="font-display text-sm font-semibold text-fg">
            {text.referencesHeading}
          </h3>
          <p className="text-xs text-fg-muted" aria-live="polite">
            {selectionSummary(countByKind(selected))}
          </p>
        </div>
        {selected.length === 0 ? (
          <p className="rounded-tile border border-dashed border-line-strong px-3 py-4 text-sm text-fg-muted">
            {text.nothingSelected} {text.referencesHelp}
          </p>
        ) : (
          <>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2">
              {selected.map((asset) => (
                <li key={asset.id} className="flex flex-col gap-1">
                  <AssetThumb
                    asset={asset}
                    className="aspect-square w-full rounded-control border border-accent"
                  />
                  <span className="truncate text-xs text-fg">{asset.name}</span>
                </li>
              ))}
            </ul>
            <Button
              variant="ghost"
              size="sm"
              className="w-fit"
              onClick={() => selection.clear(project.id)}
            >
              {REFERENCE_BOARD_TEXT.clear}
            </Button>
          </>
        )}
        <p className="text-xs text-fg-faint">{text.later}</p>
      </section>
    </PanelShell>
  );
}

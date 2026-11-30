'use client';

import { ImagePlus, Loader2, MoreHorizontal, NotebookPen, Upload } from 'lucide-react';
import { useMemo, useRef, useState, type DragEvent } from 'react';
import {
  ASSET_KIND_FILTER_LABELS,
  REFERENCE_BOARD_TEXT,
  UPLOAD_RULES,
  selectionSummary,
  type AssetKind,
} from '@config/assets_config';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { Menu } from '@/components/ui/Menu';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { cn } from '@/lib/cn';
import type { Asset } from '@/lib/schemas/asset';
import { useWorkspaceProject } from '@/features/workspace/WorkspaceProjectContext';
import { AddNoteDialog } from '../AddNoteDialog';
import { countByKind, pickAssets } from '../assetQuery';
import { useAssetStore } from '../assetStore';
import { AssetThumb } from '../AssetThumb';
import { DeleteAssetDialog } from '../DeleteAssetDialog';
import { useCategories, useProjectAssets } from '../hooks';
import { PanelEmpty, PanelShell } from '../PanelShell';
import { useFocusedId, useSelectedIds, useSelectionStore } from '../selectionStore';
import { useUploader } from '../useUploader';

const text = REFERENCE_BOARD_TEXT;
type KindFilter = 'all' | Extract<AssetKind, 'text' | 'image' | 'video'>;
const FILTERS: KindFilter[] = ['all', 'text', 'image', 'video'];
const FILTER_OPTIONS = FILTERS.map((value) => ({
  value,
  label: value === 'all' ? text.filterAll : ASSET_KIND_FILTER_LABELS[value],
}));
const ACCEPT = Object.values(UPLOAD_RULES)
  .flatMap((r) => Object.keys(r.types))
  .join(',');

interface CardProps {
  asset: Asset;
  categoryLabel: string;
  selected: boolean;
  focused: boolean;
  onToggle: () => void;
  onOpen: () => void;
  onDelete: () => void;
}

function ReferenceCard({
  asset,
  categoryLabel,
  selected,
  focused,
  onToggle,
  onOpen,
  onDelete,
}: CardProps) {
  return (
    <li
      data-asset={asset.id}
      className={cn(
        'relative flex flex-col rounded-tile border bg-surface-raised transition-colors duration-fast',
        selected ? 'border-accent bg-accent-soft' : 'border-line hover:border-line-strong',
        focused && 'outline-2 outline-offset-1 outline-line-strong outline-solid',
      )}
    >
      <button
        type="button"
        onClick={onOpen}
        aria-label={text.open(asset.name)}
        className="flex flex-col text-left"
      >
        {/* Notes get top padding so the checkbox and menu don't cover their text. */}
        <AssetThumb
          asset={asset}
          className={cn('aspect-[4/3] w-full rounded-t-tile', asset.kind === 'text' && 'pt-10')}
        />
        <span className="flex min-w-0 flex-col gap-0.5 px-2.5 py-2">
          <span className="truncate text-sm text-fg">{asset.name}</span>
          <span className="truncate text-xs text-fg-muted">{categoryLabel}</span>
        </span>
      </button>
      <div className="absolute top-1.5 left-1.5 rounded-input bg-surface/80 p-1">
        <Checkbox
          label={text.select(asset.name)}
          hideLabel
          checked={selected}
          onChange={onToggle}
        />
      </div>
      <div className="absolute top-1 right-1 rounded-control bg-surface/80">
        <Menu
          iconTrigger
          align="end"
          label={text.actions(asset.name)}
          trigger={<MoreHorizontal size={15} aria-hidden />}
          entries={[
            { kind: 'item', id: 'edit', label: text.edit, onSelect: onOpen },
            {
              kind: 'item',
              id: 'remove',
              label: text.removeFromBoard,
              onSelect: () =>
                void useAssetStore.getState().update(asset.id, { onReferenceBoard: false }),
            },
            { kind: 'separator', id: 'sep' },
            { kind: 'item', id: 'delete', label: text.delete, onSelect: onDelete },
          ]}
        />
      </div>
    </li>
  );
}

/**
 * Notes, images, and videos that guide generation. Each has a checkbox; ticked items are what the
 * next generation uses (shared through the selection store).
 */
export function ReferenceBoardPanel() {
  const project = useWorkspaceProject();
  const assets = useProjectAssets(project.id);
  const { label } = useCategories(project);
  const selectedIds = useSelectedIds(project.id);
  const focusedId = useFocusedId(project.id);
  const { upload, uploading } = useUploader(project.id);
  const [filter, setFilter] = useState<KindFilter>('all');
  const [addingNote, setAddingNote] = useState(false);
  const [deleting, setDeleting] = useState<Asset | null>(null);
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const board = useMemo(() => assets.filter((a) => a.onReferenceBoard), [assets]);
  const visible = filter === 'all' ? board : board.filter((a) => a.kind === filter);
  const selected = useMemo(() => new Set(selectedIds), [selectedIds]);
  // Only count ticks that still point at board items of this project.
  const tickedOnBoard = pickAssets(board, selectedIds);
  const selection = useSelectionStore.getState();

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    void upload([...e.dataTransfer.files]);
  };

  const toolbar = (
    <>
      <Button
        size="sm"
        icon={<NotebookPen size={14} aria-hidden />}
        onClick={() => setAddingNote(true)}
      >
        {text.addNote}
      </Button>
      <Button
        size="sm"
        icon={
          uploading ? (
            <Loader2 size={14} className="animate-spin" aria-hidden />
          ) : (
            <Upload size={14} aria-hidden />
          )
        }
        disabled={uploading}
        onClick={() => fileInput.current?.click()}
      >
        {uploading ? text.uploading : text.upload}
      </Button>
      <input
        ref={fileInput}
        type="file"
        multiple
        accept={ACCEPT}
        aria-label={text.uploadLabel}
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          void upload([...(e.target.files ?? [])]);
          e.target.value = '';
        }}
      />
      {board.length > 0 && (
        <SegmentedControl
          label={text.filterLabel}
          options={FILTER_OPTIONS}
          value={filter}
          onChange={setFilter}
          className="ml-auto"
          size="sm"
        />
      )}
    </>
  );

  const footer = board.length > 0 && (
    <>
      <p className="mr-auto text-xs text-fg-muted" aria-live="polite">
        {selectionSummary(countByKind(tickedOnBoard))}
      </p>
      <Button
        variant="ghost"
        size="sm"
        disabled={visible.every((a) => selected.has(a.id))}
        onClick={() =>
          selection.setMany(
            project.id,
            visible.map((a) => a.id),
            true,
          )
        }
      >
        {text.selectAll}
      </Button>
      <Button
        variant="ghost"
        size="sm"
        disabled={tickedOnBoard.length === 0}
        onClick={() =>
          selection.setMany(
            project.id,
            board.map((a) => a.id),
            false,
          )
        }
      >
        {text.clear}
      </Button>
    </>
  );

  return (
    <PanelShell panel="referenceBoard" toolbar={toolbar} footer={footer}>
      <div
        className={cn(
          'min-h-full rounded-tile transition-colors duration-fast',
          dragging && 'bg-accent-soft outline-2 outline-accent outline-dashed',
        )}
        onDragOver={(e) => {
          if (!e.dataTransfer.types.includes('Files')) return;
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
        }}
        onDrop={onDrop}
      >
        {board.length === 0 ? (
          <PanelEmpty
            icon={<ImagePlus size={22} aria-hidden />}
            title={text.emptyTitle}
            body={dragging ? text.dropHint : text.emptyBody}
            actions={
              <>
                <Button size="sm" onClick={() => setAddingNote(true)}>
                  {text.addNote}
                </Button>
                <Button size="sm" onClick={() => fileInput.current?.click()}>
                  {text.upload}
                </Button>
              </>
            }
          />
        ) : visible.length === 0 ? (
          <PanelEmpty body={text.noMatch} />
        ) : (
          <ul
            aria-label={text.itemsLabel}
            className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-2"
          >
            {visible.map((asset) => (
              <ReferenceCard
                key={asset.id}
                asset={asset}
                categoryLabel={label(asset.categoryId)}
                selected={selected.has(asset.id)}
                focused={asset.id === focusedId}
                onToggle={() => selection.toggle(project.id, asset.id)}
                onOpen={() => selection.focus(project.id, asset.id)}
                onDelete={() => setDeleting(asset)}
              />
            ))}
          </ul>
        )}
      </div>
      {addingNote && <AddNoteDialog project={project} onClose={() => setAddingNote(false)} />}
      <DeleteAssetDialog asset={deleting} onClose={() => setDeleting(null)} />
    </PanelShell>
  );
}

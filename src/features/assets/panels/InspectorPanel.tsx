'use client';

import { ImageIcon, Pin, RefreshCw, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import {
  ASSET_DATE_FORMAT,
  ASSET_KIND_LABELS,
  ASSET_LIMITS,
  ASSET_PURPOSE_LABELS,
  ASSET_PURPOSES,
  ASSET_SOURCE_LABELS,
  ASSET_TOAST_TEXT,
  INSPECTOR_TEXT,
  type AssetPurpose,
} from '@config/assets_config';
import { GENERATION_TOAST_TEXT } from '@config/generation_config';
import { PROMO_TYPES } from '@config/promo_config';
import { DATE_LOCALE, PROJECT_LIMITS } from '@config/projects_config';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { SelectField, TextAreaField, TextField } from '@/components/ui/Field';
import { IconButton } from '@/components/ui/IconButton';
import { TagInput } from '@/components/ui/TagInput';
import { findModel } from '@/lib/models';
import type { Asset, AssetPatch } from '@/lib/schemas/asset';
import { setUpRegeneration } from '@/features/generation/regenerate';
import { useProjectStore } from '@/features/projects/projectStore';
import { formatBytes } from '@/features/settings/storageUsage';
import { useWorkspaceProject } from '@/features/workspace/WorkspaceProjectContext';
import { toast } from '@/stores/toastStore';
import { NO_CATEGORY, NO_PROMO_TYPE, pickAssets } from '../assetQuery';
import { useAssetStore } from '../assetStore';
import { DeleteAssetDialog } from '../DeleteAssetDialog';
import { categoryOptions, useCategories, useProjectAssets } from '../hooks';
import { PanelEmpty, PanelShell } from '../PanelShell';
import { useFocusedId, useSelectedIds, useSelectionStore } from '../selectionStore';

const text = INSPECTOR_TEXT;

const save = (id: string, patch: AssetPatch) => void useAssetStore.getState().update(id, patch);

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-fg-muted">{label}</dt>
      <dd className="text-fg tabular-nums">{children}</dd>
    </>
  );
}

/** Text fields keep a local draft and save when they lose focus (if the value is valid). */
function Editor({ asset }: { asset: Asset }) {
  const project = useWorkspaceProject();
  const { list } = useCategories(project);
  const all = useProjectAssets(project.id);
  const selectedIds = useSelectedIds(project.id);
  const [name, setName] = useState(asset.name);
  const [description, setDescription] = useState(asset.description);
  const [note, setNote] = useState(asset.text ?? '');
  const [deleting, setDeleting] = useState(false);
  const [showPrompt, setShowPrompt] = useState(false);
  const isCover = project.coverAssetId === asset.id;
  const inputs = asset.lineage ? asset.lineage.inputAssetIds : [];
  const inputAssets = pickAssets(all, inputs);
  // Pins to deleted assets are skipped.
  const pinned = pickAssets(all, asset.pinnedReferenceIds);
  const selection = useSelectionStore.getState();

  const setCover = async (on: boolean) => {
    await useProjectStore.getState().update(project.id, { coverAssetId: on ? asset.id : null });
    if (on) toast({ title: ASSET_TOAST_TEXT.coverSet, body: project.name });
  };

  return (
    <div className="flex flex-col gap-4">
      <TextField
        label={text.nameLabel}
        value={name}
        maxLength={ASSET_LIMITS.nameMax}
        onChange={(e) => setName(e.target.value)}
        onBlur={() => {
          const trimmed = name.trim();
          if (!trimmed) setName(asset.name);
          else if (trimmed !== asset.name) save(asset.id, { name: trimmed });
        }}
      />
      {asset.kind === 'text' && (
        <TextAreaField
          label={text.noteLabel}
          value={note}
          rows={6}
          maxLength={ASSET_LIMITS.textMax}
          onChange={(e) => setNote(e.target.value)}
          onBlur={() => {
            if (!note.trim()) setNote(asset.text ?? '');
            else if (note !== asset.text) save(asset.id, { text: note });
          }}
        />
      )}
      <TextAreaField
        label={text.descriptionLabel}
        help={text.descriptionHelp}
        value={description}
        rows={3}
        maxLength={ASSET_LIMITS.descriptionMax}
        onChange={(e) => setDescription(e.target.value)}
        onBlur={() => {
          if (description !== asset.description) save(asset.id, { description });
        }}
      />
      <SelectField
        label={text.purposeLabel}
        value={asset.purpose}
        options={ASSET_PURPOSES.map((p) => ({ value: p, label: ASSET_PURPOSE_LABELS[p] }))}
        onChange={(e) => save(asset.id, { purpose: e.target.value as AssetPurpose })}
      />
      {asset.purpose === 'game' && (
        <SelectField
          label={text.categoryLabel}
          value={asset.categoryId ?? NO_CATEGORY}
          options={categoryOptions(list, NO_CATEGORY)}
          onChange={(e) =>
            save(asset.id, {
              categoryId: e.target.value === NO_CATEGORY ? null : e.target.value,
            })
          }
        />
      )}
      {asset.purpose === 'promo' && (
        <SelectField
          label={text.promoTypeLabel}
          value={asset.promoType ?? NO_PROMO_TYPE}
          options={[
            { value: NO_PROMO_TYPE, label: text.noPromoType },
            ...PROMO_TYPES.map((p) => ({ value: p.id, label: p.label })),
          ]}
          onChange={(e) =>
            save(asset.id, {
              promoType: e.target.value === NO_PROMO_TYPE ? null : e.target.value,
            })
          }
        />
      )}
      <TagInput
        label={text.tagsLabel}
        placeholder={text.tagsPlaceholder}
        value={asset.tags}
        onChange={(tags) => save(asset.id, { tags })}
        maxTags={PROJECT_LIMITS.tagsMax}
        maxLength={PROJECT_LIMITS.tagMax}
      />
      <div className="flex flex-col gap-2.5">
        <Checkbox
          label={text.selected}
          checked={selectedIds.includes(asset.id)}
          onChange={() => selection.toggle(project.id, asset.id)}
        />
        <Checkbox
          label={text.onBoard}
          checked={asset.onReferenceBoard}
          onChange={(e) => save(asset.id, { onReferenceBoard: e.target.checked })}
        />
      </div>

      <div className="flex flex-wrap gap-2">
        {asset.kind === 'image' &&
          (isCover ? (
            <Button size="sm" variant="ghost" onClick={() => void setCover(false)}>
              {text.removeCover}
            </Button>
          ) : (
            <Button
              size="sm"
              icon={<ImageIcon size={14} aria-hidden />}
              onClick={() => void setCover(true)}
            >
              {text.cover}
            </Button>
          ))}
        <Button
          size="sm"
          variant="danger"
          icon={<Trash2 size={14} aria-hidden />}
          onClick={() => setDeleting(true)}
        >
          {text.delete}
        </Button>
      </div>

      <section className="flex flex-col gap-2 border-t border-line pt-4">
        <h3 className="text-xs font-medium text-fg-muted">{text.detailsHeading}</h3>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-xs">
          <Row label={text.kind}>{ASSET_KIND_LABELS[asset.kind].one}</Row>
          <Row label={text.source}>{ASSET_SOURCE_LABELS[asset.source]}</Row>
          {asset.file && <Row label={text.size}>{formatBytes(asset.file.size)}</Row>}
          {asset.file?.width && asset.file.height && (
            <Row label={text.dimensions}>{text.pixels(asset.file.width, asset.file.height)}</Row>
          )}
          {asset.file?.durationMs !== undefined && (
            <Row label={text.duration}>{text.seconds(asset.file.durationMs / 1000)}</Row>
          )}
          <Row label={text.created}>
            {new Date(asset.createdAt).toLocaleString(DATE_LOCALE, ASSET_DATE_FORMAT)}
          </Row>
        </dl>
      </section>

      {asset.kind !== 'text' && (
        <section className="flex flex-col gap-2 border-t border-line pt-4">
          <h3 className="text-xs font-medium text-fg-muted">{text.consistencyHeading}</h3>
          <p className="text-xs text-fg-muted">{text.pinnedHelp}</p>
          {pinned.length > 0 ? (
            <ul className="flex flex-wrap gap-1.5" aria-label={text.consistencyHeading}>
              {pinned.map((ref) => (
                <li
                  key={ref.id}
                  className="flex items-center gap-1 rounded-input bg-surface-sunken py-0.5 pr-0.5 pl-2 text-xs text-fg"
                >
                  <button
                    type="button"
                    className="max-w-40 truncate hover:underline"
                    onClick={() => selection.focus(project.id, ref.id)}
                  >
                    {ref.name}
                  </button>
                  <IconButton
                    label={text.unpin(ref.name)}
                    icon={<X size={12} aria-hidden />}
                    className="size-5"
                    onClick={() =>
                      save(asset.id, {
                        pinnedReferenceIds: asset.pinnedReferenceIds.filter((id) => id !== ref.id),
                      })
                    }
                  />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-fg-faint">{text.pinnedNone}</p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              icon={<Pin size={14} aria-hidden />}
              disabled={selectedIds.length === 0}
              onClick={() =>
                save(asset.id, {
                  pinnedReferenceIds: [...new Set([...asset.pinnedReferenceIds, ...selectedIds])],
                })
              }
            >
              {text.pinTicked(selectedIds.length)}
            </Button>
            <Button
              size="sm"
              icon={<RefreshCw size={14} aria-hidden />}
              title={text.regenerateHelp}
              onClick={() => {
                setUpRegeneration(asset, all);
                toast({
                  title: GENERATION_TOAST_TEXT.regenerateReady,
                  body: GENERATION_TOAST_TEXT.regenerateReadyBody,
                });
              }}
            >
              {text.regenerate}
            </Button>
          </div>
        </section>
      )}

      {asset.lineage && (
        <section className="flex flex-col gap-2 border-t border-line pt-4">
          <h3 className="text-xs font-medium text-fg-muted">{text.lineageHeading}</h3>
          {inputs.length > 0 && (
            <ul className="flex flex-col gap-1 text-xs">
              {inputs.map((id) => {
                const input = inputAssets.find((a) => a.id === id);
                return (
                  <li key={id}>
                    {input ? (
                      <button
                        type="button"
                        className="text-accent hover:underline"
                        onClick={() => selection.focus(project.id, id)}
                      >
                        {input.name}
                      </button>
                    ) : (
                      <span className="text-fg-faint">{text.lineageMissing}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {asset.lineage.model && (
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 text-xs">
              <Row label={text.lineageModel}>
                {findModel(asset.lineage.model)?.label ?? asset.lineage.model}
              </Row>
            </dl>
          )}
          {asset.lineage.prompt && (
            <>
              <button
                type="button"
                aria-expanded={showPrompt}
                className="w-fit text-xs text-accent hover:underline"
                onClick={() => setShowPrompt((v) => !v)}
              >
                {showPrompt ? text.hidePrompt : text.showPrompt}
              </button>
              {showPrompt && (
                <pre className="max-h-56 overflow-auto rounded-control bg-surface-sunken p-2.5 font-body text-xs leading-relaxed whitespace-pre-wrap text-fg-muted">
                  {asset.lineage.prompt}
                </pre>
              )}
            </>
          )}
        </section>
      )}

      <DeleteAssetDialog asset={deleting ? asset : null} onClose={() => setDeleting(false)} />
    </div>
  );
}

/** Details and settings of the asset open in the Workspace. */
export function InspectorPanel() {
  const project = useWorkspaceProject();
  const focusedId = useFocusedId(project.id);
  const asset = useAssetStore((s) =>
    focusedId ? s.assets.find((a) => a.id === focusedId && a.projectId === project.id) : undefined,
  );
  return (
    <PanelShell panel="inspector">
      {asset ? (
        // Re-mount per asset so drafts never carry over to another asset.
        <Editor key={asset.id} asset={asset} />
      ) : (
        <PanelEmpty icon={<SlidersHorizontal size={22} aria-hidden />} body={text.emptyBody} />
      )}
    </PanelShell>
  );
}

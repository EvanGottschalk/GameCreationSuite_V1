import type { OutputTypeId } from '@config/generation_config';
import { useSelectionStore } from '@/features/assets/selectionStore';
import type { Asset } from '@/lib/schemas/asset';
import { useGenerationStore } from './generationStore';

/**
 * Consistency aid: sets up the Generation panel to make a new version of `asset`. Ticks the
 * references it was made from plus its pinned references (in that order, skipping deleted ones),
 * and picks its category, output type, and model. The user then adds instructions and generates.
 */
export function setUpRegeneration(asset: Asset, projectAssets: Asset[]): void {
  const exists = new Set(projectAssets.map((a) => a.id));
  const ids = [
    ...new Set([...(asset.lineage?.inputAssetIds ?? []), ...asset.pinnedReferenceIds]),
  ].filter((id) => exists.has(id));
  useSelectionStore.getState().setSelected(asset.projectId, ids);

  const outputType: OutputTypeId = asset.kind === 'video' ? 'video_loop' : 'image';
  const store = useGenerationStore.getState();
  const current = store.drafts[asset.projectId];
  const model = asset.lineage?.model;
  store.setDraft(asset.projectId, {
    basedOnAssetId: asset.id,
    outputType,
    message: '',
    ...(asset.categoryId ? { categoryId: asset.categoryId } : {}),
    ...(model ? { models: { ...current?.models, [outputType]: model } } : {}),
  });
}

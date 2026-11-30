import type { AssetKind, AssetPurpose, AssetSource } from '@config/assets_config';
import type { Asset, NewAsset } from '@/lib/schemas/asset';

export interface AssetFilters {
  search: string;
  purpose: AssetPurpose | 'any';
  /** A category id, 'none' for uncategorized, or 'any'. */
  categoryId: string;
  kind: AssetKind | 'any';
  source: AssetSource | 'any';
  tag: string;
}

export const EMPTY_FILTERS: AssetFilters = {
  search: '',
  purpose: 'any',
  categoryId: 'any',
  kind: 'any',
  source: 'any',
  tag: '',
};

export const NO_CATEGORY = 'none';
// Select value for "no promo type" (Inspector).
export const NO_PROMO_TYPE = 'none';

export function filtersActive(f: AssetFilters): boolean {
  return JSON.stringify(f) !== JSON.stringify(EMPTY_FILTERS);
}

/** A project's assets, newest first. */
export function projectAssets(assets: Asset[], projectId: string): Asset[] {
  return assets
    .filter((a) => a.projectId === projectId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Applies the Asset Library filters. Search matches name, description, note text, and tags. */
export function filterAssets(assets: Asset[], f: AssetFilters): Asset[] {
  const q = f.search.trim().toLowerCase();
  return assets.filter((a) => {
    if (f.purpose !== 'any' && a.purpose !== f.purpose) return false;
    if (f.kind !== 'any' && a.kind !== f.kind) return false;
    if (f.source !== 'any' && a.source !== f.source) return false;
    if (f.categoryId === NO_CATEGORY && a.categoryId !== null) return false;
    if (f.categoryId !== 'any' && f.categoryId !== NO_CATEGORY && a.categoryId !== f.categoryId)
      return false;
    if (f.tag && !a.tags.includes(f.tag)) return false;
    if (!q) return true;
    return [a.name, a.description, a.text ?? '', ...a.tags].some((s) =>
      s.toLowerCase().includes(q),
    );
  });
}

/** Every tag used in `assets`, sorted. */
export function usedTags(assets: Asset[]): string[] {
  return [...new Set(assets.flatMap((a) => a.tags))].sort();
}

/** How many of each kind are in `assets`. */
export function countByKind(assets: Asset[]): Partial<Record<AssetKind, number>> {
  const counts: Partial<Record<AssetKind, number>> = {};
  for (const a of assets) counts[a.kind] = (counts[a.kind] ?? 0) + 1;
  return counts;
}

/** The assets in `ids`, in the order of `ids`, skipping ids that no longer exist. */
export function pickAssets(assets: Asset[], ids: string[]): Asset[] {
  const byId = new Map(assets.map((a) => [a.id, a]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

/** File keys used by `removed` that no asset in `remaining` still points to (safe to delete). */
export function unusedFileKeys(removed: Asset[], remaining: Asset[]): string[] {
  const stillUsed = new Set(remaining.flatMap((a) => (a.file ? [a.file.key] : [])));
  const keys = removed.flatMap((a) => (a.file ? [a.file.key] : []));
  return [...new Set(keys)].filter((k) => !stillUsed.has(k));
}

/**
 * Inputs for copying a project's assets into another project. Files are shared, not copied (a
 * file is deleted only when no asset uses it any more). Lineage still points at the old ids;
 * the caller remaps it once the copies have ids.
 */
export function copyInputs(source: Asset[], toProjectId: string): NewAsset[] {
  return source.map((asset) => {
    const copy: Partial<Asset> = structuredClone(asset);
    delete copy.id;
    delete copy.createdAt;
    delete copy.updatedAt;
    return { ...(copy as NewAsset), projectId: toProjectId };
  });
}

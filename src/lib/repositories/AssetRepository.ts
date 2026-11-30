import type { Asset, AssetPatch, NewAsset } from '@/lib/schemas/asset';

/**
 * Where asset records are stored (the files themselves go through the StorageService). The
 * localStorage version is used until Phase 9 swaps in the API/database version. All async.
 */
export interface AssetRepository {
  /** Every asset in every project. `skipped` counts stored entries that were unreadable. */
  list(): Promise<{ assets: Asset[]; skipped: number }>;
  create(input: NewAsset): Promise<Asset>;
  /** Creates several at once (used when duplicating a project). */
  createMany(inputs: NewAsset[]): Promise<Asset[]>;
  /** Applies `patch` and bumps `updatedAt`. Throws if the asset doesn't exist. */
  update(id: string, patch: AssetPatch): Promise<Asset>;
  /** Deletes the records with these ids. Missing ids are ignored. */
  remove(ids: string[]): Promise<void>;
}

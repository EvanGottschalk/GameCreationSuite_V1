import { create } from 'zustand';
import { ASSET_TOAST_TEXT, UPLOAD_CONCURRENCY } from '@config/assets_config';
import { uploadKindFor } from '@/lib/files/fileKeys';
import { deleteFile, probeMedia, uploadFile } from '@/lib/files/fileClient';
import type { AssetRepository } from '@/lib/repositories/AssetRepository';
import { assetRepository } from '@/lib/repositories/apiAssetRepository';
import {
  fileDisplayName,
  noteName,
  type Asset,
  type AssetPatch,
  type NewAsset,
} from '@/lib/schemas/asset';
import { useProjectStore } from '@/features/projects/projectStore';
import { toast } from '@/stores/toastStore';
import { copyInputs, unusedFileKeys } from './assetQuery';
import { useSelectionStore } from './selectionStore';

export interface NoteInput {
  projectId: string;
  title: string;
  text: string;
  categoryId: string | null;
  tags: string[];
}

export interface UploadOutcome {
  uploaded: Asset[];
  failed: { name: string; error: string }[];
}

interface AssetState {
  /** Every asset in every project (single-user, so the whole set is small). */
  assets: Asset[];
  loaded: boolean;

  /** Reads all assets once (later calls are no-ops unless `force`). Also restores selections. */
  load: (force?: boolean) => Promise<void>;
  addNote: (input: NoteInput) => Promise<Asset>;
  /** Uploads files one by one. Each success becomes an asset on the Reference Board. */
  uploadFiles: (
    projectId: string,
    files: File[],
    categoryId?: string | null,
  ) => Promise<UploadOutcome>;
  update: (id: string, patch: AssetPatch) => Promise<Asset>;
  /** Deletes assets, files no other asset uses, their ticks, and a project cover pointing at them. */
  remove: (ids: string[]) => Promise<void>;
  /** Deletes every asset of a project (when the project is deleted). */
  removeProjectAssets: (projectId: string) => Promise<void>;
  /** Copies a project's assets into another project. Returns old id → new id. */
  copyProjectAssets: (fromProjectId: string, toProjectId: string) => Promise<Map<string, string>>;
  /** Adds an asset whose file is already stored (a generated result). */
  addGenerated: (input: NewAsset) => Promise<Asset>;
}

let repository: AssetRepository = assetRepository;
/** Swaps the repository (unit tests use the localStorage one with an in-memory store). */
export function setAssetRepository(next: AssetRepository) {
  repository = next;
}

let loading: Promise<void> | null = null;

/**
 * Runs `task` on every item with at most `limit` running at once. Returns one promise per item,
 * in order; each settles on its own (a failure doesn't stop the others).
 */
function inBatches<T, R>(items: T[], limit: number, task: (item: T) => Promise<R>): Promise<R>[] {
  let free = limit;
  const waiting: (() => void)[] = [];
  const acquire = async () => {
    if (free > 0) free -= 1;
    else await new Promise<void>((resolve) => waiting.push(resolve));
  };
  // A finished task hands its place to the next waiting one, or frees it.
  const release = () => {
    const next = waiting.shift();
    if (next) next();
    else free += 1;
  };
  const results = items.map(async (item) => {
    await acquire();
    try {
      return await task(item);
    } finally {
      release();
    }
  });
  // Failures are read later, in order; don't report them as unhandled meanwhile.
  results.forEach((p) => p.catch(() => undefined));
  return results;
}

/**
 * The asset cache. Like the project store, every change goes through the repository first.
 * Files go through /api/uploads and /api/files.
 */
export const useAssetStore = create<AssetState>()((set, get) => ({
  assets: [],
  loaded: false,

  load: (force = false) => {
    if (get().loaded && !force) return Promise.resolve();
    loading ??= (async () => {
      await useSelectionStore.persist.rehydrate();
      const { assets, skipped } = await repository.list();
      set({ assets, loaded: true });
      if (skipped > 0) {
        toast({
          title: ASSET_TOAST_TEXT.loadFailed,
          body: ASSET_TOAST_TEXT.loadFailedBody,
          tone: 'danger',
        });
      }
    })().finally(() => {
      loading = null;
    });
    return loading;
  },

  addNote: async ({ projectId, title, text, categoryId, tags }) => {
    const asset = await repository.create({
      projectId,
      name: noteName(title, text),
      description: '',
      purpose: 'game',
      categoryId,
      promoType: null,
      tags,
      kind: 'text',
      text: text.trim(),
      file: null,
      source: 'uploaded',
      lineage: null,
      onReferenceBoard: true,
    });
    set((s) => ({ assets: [...s.assets, asset] }));
    return asset;
  },

  uploadFiles: async (projectId, files, categoryId = null) => {
    const outcome: UploadOutcome = { uploaded: [], failed: [] };
    // Files travel to storage a few at a time; their records are then created in the order picked.
    const transfers = inBatches(files, UPLOAD_CONCURRENCY, (file) =>
      Promise.all([probeMedia(file), uploadFile(projectId, file)]),
    );
    for (const [index, file] of files.entries()) {
      try {
        const [info, ref] = await transfers[index];
        const input: NewAsset = {
          projectId,
          name: fileDisplayName(file.name),
          description: '',
          purpose: 'game',
          categoryId,
          promoType: null,
          tags: [],
          kind: uploadKindFor(ref.mimeType) ?? 'image',
          text: null,
          file: { ...ref, ...info },
          source: 'uploaded',
          lineage: null,
          onReferenceBoard: true,
        };
        try {
          const asset = await repository.create(input);
          outcome.uploaded.push(asset);
          set((s) => ({ assets: [...s.assets, asset] }));
        } catch (error) {
          await deleteFile(ref.key);
          throw error;
        }
      } catch (error) {
        outcome.failed.push({ name: file.name, error: (error as Error).message });
      }
    }
    return outcome;
  },

  update: async (id, patch) => {
    const asset = await repository.update(id, patch);
    set((s) => ({ assets: s.assets.map((a) => (a.id === id ? asset : a)) }));
    return asset;
  },

  remove: async (ids) => {
    const drop = new Set(ids);
    const removed = get().assets.filter((a) => drop.has(a.id));
    if (!removed.length) return;
    await repository.remove(ids);
    const remaining = get().assets.filter((a) => !drop.has(a.id));
    set({ assets: remaining });
    useSelectionStore.getState().forget(ids);
    // A deleted cover image leaves the project with its monogram again.
    const projects = useProjectStore.getState();
    for (const project of projects.projects) {
      if (project.coverAssetId && drop.has(project.coverAssetId)) {
        await projects.update(project.id, { coverAssetId: null });
      }
    }
    await Promise.all(unusedFileKeys(removed, remaining).map(deleteFile));
  },

  removeProjectAssets: async (projectId) => {
    const ids = get()
      .assets.filter((a) => a.projectId === projectId)
      .map((a) => a.id);
    await get().remove(ids);
    useSelectionStore.getState().forgetProject(projectId);
  },

  copyProjectAssets: async (fromProjectId, toProjectId) => {
    const source = get().assets.filter((a) => a.projectId === fromProjectId);
    const created = await repository.createMany(copyInputs(source, toProjectId));
    const idMap = new Map(source.map((a, i) => [a.id, created[i].id]));
    // Point copied lineage and pins at the copies.
    const remap = (ids: string[]) => ids.map((id) => idMap.get(id) ?? id);
    const final = await Promise.all(
      created.map((a) =>
        a.lineage || a.pinnedReferenceIds.length
          ? repository.update(a.id, {
              lineage: a.lineage
                ? { ...a.lineage, inputAssetIds: remap(a.lineage.inputAssetIds) }
                : null,
              pinnedReferenceIds: remap(a.pinnedReferenceIds),
            })
          : a,
      ),
    );
    set((s) => ({ assets: [...s.assets, ...final] }));
    return idMap;
  },

  addGenerated: async (input) => {
    const asset = await repository.create(input);
    set((s) => ({ assets: [...s.assets, asset] }));
    return asset;
  },
}));

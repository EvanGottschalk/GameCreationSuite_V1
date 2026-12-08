import { create } from 'zustand';
import { ASSET_TOAST_TEXT, UPLOAD_CONCURRENCY } from '@config/assets_config';
import { DATA_ERRORS } from '@config/data_config';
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
import { withUndo } from '@/lib/undo';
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
  /** Why the last load failed (shown with a Try again button), or null. */
  error: string | null;

  /**
   * Reads all assets once (later calls are no-ops unless `force`). Also restores selections.
   * Rejects if it can't.
   */
  load: (force?: boolean) => Promise<void>;
  /** `load` for pages: never rejects; a failure shows through `error`. */
  ensureLoaded: (force?: boolean) => void;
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
  /**
   * Deletes assets with an Undo toast: they disappear now and are deleted (`remove`) when the
   * toast closes, unless the user chooses Undo.
   */
  removeWithUndo: (ids: string[], title: string, body?: string) => void;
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

// Assets deleted with Undo whose window is still open: hidden from the cache, not yet deleted.
// Their files count as in use, so deleting a neighbour never removes a file Undo would need.
const awaitingUndo = new Map<string, Asset>();

/**
 * Deletes assets on the server, then their ticks, a project cover pointing at them, and files
 * nothing else uses. Works from the list given (the assets may already be hidden from view).
 */
async function purge(removed: Asset[]): Promise<void> {
  if (!removed.length) return;
  const ids = removed.map((a) => a.id);
  const drop = new Set(ids);
  await repository.remove(ids);
  const remaining = useAssetStore.getState().assets.filter((a) => !drop.has(a.id));
  useAssetStore.setState({ assets: remaining });
  useSelectionStore.getState().forget(ids);
  // A deleted cover image leaves the project with its monogram again.
  const projects = useProjectStore.getState();
  for (const project of projects.projects) {
    if (project.coverAssetId && drop.has(project.coverAssetId)) {
      await projects.update(project.id, { coverAssetId: null });
    }
  }
  const stillNeeded = [...remaining, ...[...awaitingUndo.values()].filter((a) => !drop.has(a.id))];
  await Promise.all(unusedFileKeys(removed, stillNeeded).map(deleteFile));
}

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
  error: null,

  load: (force = false) => {
    if (get().loaded && !force) return Promise.resolve();
    loading ??= (async () => {
      if (get().error) set({ error: null });
      let list: Awaited<ReturnType<AssetRepository['list']>>;
      try {
        await useSelectionStore.persist.rehydrate();
        list = await repository.list();
      } catch (error) {
        set({ error: (error as Error).message || DATA_ERRORS.unavailable });
        throw error;
      }
      const { assets, skipped } = list;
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

  ensureLoaded: (force = false) => {
    get()
      .load(force)
      .catch(() => undefined);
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
    await purge(get().assets.filter((a) => drop.has(a.id)));
  },

  removeWithUndo: (ids, title, body) => {
    const drop = new Set(ids);
    // Remember where each one was, so Undo puts them back in the same order.
    const hidden = get()
      .assets.map((asset, index) => ({ asset, index }))
      .filter(({ asset }) => drop.has(asset.id));
    if (!hidden.length) return;
    const removed = hidden.map((h) => h.asset);
    removed.forEach((a) => awaitingUndo.set(a.id, a));
    set((s) => ({ assets: s.assets.filter((a) => !drop.has(a.id)) }));
    withUndo({
      title,
      body,
      undo: () => {
        ids.forEach((id) => awaitingUndo.delete(id));
        set((s) => {
          const assets = s.assets.filter((a) => !drop.has(a.id));
          for (const { asset, index } of hidden) assets.splice(index, 0, asset);
          return { assets };
        });
      },
      commit: async () => {
        try {
          await purge(removed);
        } finally {
          ids.forEach((id) => awaitingUndo.delete(id));
        }
      },
    });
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

import { ASSETS_STORAGE_KEY, ASSETS_STORAGE_VERSION } from '@config/assets_config';
import { assetSchema, newAssetSchema, type Asset } from '@/lib/schemas/asset';
import { normalizeTags } from '@/lib/schemas/project';
import type { AssetRepository } from './AssetRepository';
import type { KeyValueStorage } from './localProjectRepository';

interface StoredAssets {
  version: number;
  assets: unknown[];
}

/**
 * Asset records stored as one JSON document in localStorage. Like projects, each entry is
 * validated on read; unreadable ones are skipped and counted, and written back untouched.
 */
export function createLocalAssetRepository(
  storage: () => KeyValueStorage = () => localStorage,
  now: () => Date = () => new Date(),
  newId: () => string = () => crypto.randomUUID(),
): AssetRepository {
  let unreadable: unknown[] = [];

  function readAll(): { assets: Asset[]; skipped: number } {
    unreadable = [];
    const raw = storage().getItem(ASSETS_STORAGE_KEY);
    if (!raw) return { assets: [], skipped: 0 };
    let parsed: StoredAssets;
    try {
      parsed = JSON.parse(raw) as StoredAssets;
    } catch {
      unreadable = [raw];
      return { assets: [], skipped: 1 };
    }
    const items = Array.isArray(parsed?.assets) ? parsed.assets : [parsed];
    if (parsed?.version !== ASSETS_STORAGE_VERSION) {
      unreadable = items;
      return { assets: [], skipped: items.length };
    }
    const assets: Asset[] = [];
    for (const item of items) {
      const result = assetSchema.safeParse(item);
      if (result.success) assets.push(result.data);
      else unreadable.push(item);
    }
    return { assets, skipped: unreadable.length };
  }

  function writeAll(assets: Asset[]) {
    const doc: StoredAssets = {
      version: ASSETS_STORAGE_VERSION,
      assets: [...assets, ...unreadable],
    };
    storage().setItem(ASSETS_STORAGE_KEY, JSON.stringify(doc));
  }

  function build(input: Parameters<AssetRepository['create']>[0], stamp: string): Asset {
    const data = newAssetSchema.parse({ ...input, tags: normalizeTags(input.tags) });
    return { ...data, id: newId(), createdAt: stamp, updatedAt: stamp };
  }

  return {
    async list() {
      return readAll();
    },

    async create(input) {
      const asset = build(input, now().toISOString());
      writeAll([...readAll().assets, asset]);
      return asset;
    },

    async createMany(inputs) {
      const stamp = now().toISOString();
      const created = inputs.map((input) => build(input, stamp));
      writeAll([...readAll().assets, ...created]);
      return created;
    },

    async update(id, patch) {
      const { assets } = readAll();
      const index = assets.findIndex((a) => a.id === id);
      if (index < 0) throw new Error(`Asset ${id} not found`);
      const next = assetSchema.parse({
        ...assets[index],
        ...patch,
        ...(patch.tags ? { tags: normalizeTags(patch.tags) } : {}),
        updatedAt: now().toISOString(),
      });
      assets[index] = next;
      writeAll(assets);
      return next;
    },

    async remove(ids) {
      const drop = new Set(ids);
      writeAll(readAll().assets.filter((a) => !drop.has(a.id)));
    },
  };
}

/** The repository the app uses today. */
export const assetRepository: AssetRepository = createLocalAssetRepository();

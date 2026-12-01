import { assetRoute, ASSETS_DELETE_ROUTE, ASSETS_ROUTE } from '@config/data_config';
import { apiJson } from '@/lib/data/apiClient';
import { ensureLocalImport } from '@/lib/data/localImport';
import type { Asset } from '@/lib/schemas/asset';
import type { AssetRepository } from './AssetRepository';

/** Asset records in the database through /api/assets (Phase 9). */
export function createApiAssetRepository(): AssetRepository {
  return {
    async list() {
      await ensureLocalImport();
      return apiJson<{ assets: Asset[]; skipped: number }>(ASSETS_ROUTE);
    },
    create: (input) => apiJson<Asset>(ASSETS_ROUTE, { method: 'POST', json: input }),
    async createMany(inputs) {
      if (!inputs.length) return [];
      const res = await apiJson<{ assets: Asset[] }>(ASSETS_ROUTE, {
        method: 'POST',
        json: { assets: inputs },
      });
      return res.assets;
    },
    update: (id, patch) => apiJson<Asset>(assetRoute(id), { method: 'PATCH', json: patch }),
    async remove(ids) {
      if (!ids.length) return;
      await apiJson<void>(ASSETS_DELETE_ROUTE, { method: 'POST', json: { ids } });
    },
  };
}

/** The repository the app uses. */
export const assetRepository: AssetRepository = createApiAssetRepository();

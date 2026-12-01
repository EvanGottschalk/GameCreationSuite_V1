import type { PrismaClient } from '@/generated/prisma/client';
import { NotFoundError } from '@/lib/server/data/projects';

/** Where game manifests are kept: the GameManifest table (Phase 9; disk files before). */
export interface ManifestStore {
  /** The stored JSON text, or null if there is none. */
  get(projectId: string): Promise<string | null>;
  put(projectId: string, json: string): Promise<void>;
}

/**
 * Manifests in Postgres, scoped to one owner: a manifest is only written for, and read from, a
 * project that owner has.
 */
export function createDbManifestStore(db: PrismaClient, ownerId: string): ManifestStore {
  return {
    async get(projectId) {
      const row = await db.gameManifest.findFirst({
        where: { projectId, project: { ownerId } },
      });
      return row?.json ?? null;
    },
    async put(projectId, json) {
      const owned = await db.project.count({ where: { id: projectId, ownerId } });
      if (!owned) throw new NotFoundError(`Project ${projectId} not found`);
      await db.gameManifest.upsert({
        where: { projectId },
        create: { projectId, json },
        update: { json },
      });
    },
  };
}

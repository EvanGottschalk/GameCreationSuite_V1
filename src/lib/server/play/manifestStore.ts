import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { MANIFEST_STORAGE_DIR } from '@config/game_config';
import { isSafeId } from '@/lib/files/fileKeys';

/** Where game manifests are kept. Disk in development; the database from Phase 9. */
export interface ManifestStore {
  /** The stored JSON text, or null if there is none. */
  get(projectId: string): Promise<string | null>;
  put(projectId: string, json: string): Promise<void>;
}

/** Keeps each manifest as `<dir>/<projectId>.json`, written atomically. */
export function createDiskManifestStore(dir: string): ManifestStore {
  const file = (projectId: string) => {
    if (!isSafeId(projectId)) throw new Error('bad project id');
    return path.join(dir, `${projectId}.json`);
  };
  return {
    async get(projectId) {
      try {
        return await readFile(file(projectId), 'utf8');
      } catch {
        return null;
      }
    },
    async put(projectId, json) {
      await mkdir(dir, { recursive: true });
      const target = file(projectId);
      const temp = `${target}.${process.pid}.tmp`;
      await writeFile(temp, json, 'utf8');
      await rename(temp, target);
    },
  };
}

let store: ManifestStore | null = null;

export function getManifestStore(): ManifestStore {
  store ??= createDiskManifestStore(
    path.join(/*turbopackIgnore: true*/ process.cwd(), MANIFEST_STORAGE_DIR),
  );
  return store;
}

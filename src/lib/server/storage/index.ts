import path from 'node:path';
import { FILE_STORAGE_DIR } from '@config/assets_config';
import { createDiskStorageService } from './diskStorageService';
import type { StorageService } from './StorageService';

let service: StorageService | null = null;

/** The app's file storage. Disk in development; Phase 9 switches to R2 when its env vars are set. */
export function getStorageService(): StorageService {
  // The ignore comment stops Turbopack from tracing (and shipping) the whole project because of
  // this runtime path; the folder only holds user uploads.
  service ??= createDiskStorageService(
    path.join(/*turbopackIgnore: true*/ process.cwd(), FILE_STORAGE_DIR),
  );
  return service;
}

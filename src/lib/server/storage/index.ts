import path from 'node:path';
import { FILE_STORAGE_DIR } from '@config/assets_config';
import { FILE_STORAGE_ENV } from '@config/data_config';
import { createDiskStorageService } from './diskStorageService';
import { createR2StorageService, r2SettingsFromEnv } from './r2StorageService';
import type { StorageService } from './StorageService';

let service: StorageService | null = null;
let disk: StorageService | null = null;

/** The local-disk storage (development files, and the source when moving old files to R2). */
export function getDiskStorageService(): StorageService {
  // The ignore comment stops Turbopack from tracing (and shipping) the whole project because of
  // this runtime path; the folder only holds user uploads.
  disk ??= createDiskStorageService(
    path.join(/*turbopackIgnore: true*/ process.cwd(), FILE_STORAGE_DIR),
  );
  return disk;
}

/** True when files go to Cloudflare R2 (its values are set and FILE_STORAGE isn't "disk"). */
export function usesR2(): boolean {
  return process.env[FILE_STORAGE_ENV] !== 'disk' && !!r2SettingsFromEnv();
}

/** The app's file storage: Cloudflare R2 when it's set up, otherwise the local disk. */
export function getStorageService(): StorageService {
  if (service) return service;
  const r2 = process.env[FILE_STORAGE_ENV] === 'disk' ? null : r2SettingsFromEnv();
  service = r2 ? createR2StorageService(r2) : getDiskStorageService();
  return service;
}

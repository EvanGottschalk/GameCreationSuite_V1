import { BYTE_UNITS, STORAGE_AREAS, type StorageAreaId } from '@config/app_settings_config';
import type { KeyValueStorage } from '@/lib/repositories/localProjectRepository';

export interface StorageUsage {
  areas: { id: StorageAreaId; label: string; bytes: number }[];
  totalBytes: number;
}

/**
 * Approximate localStorage space per area. Browsers store strings as UTF-16, so each character of
 * the key and value counts as 2 bytes.
 */
export function measureStorage(storage: Pick<KeyValueStorage, 'getItem'>): StorageUsage {
  const areas = STORAGE_AREAS.map((area) => ({
    id: area.id,
    label: area.label,
    bytes: area.keys.reduce((sum, key) => {
      const value = storage.getItem(key);
      return value === null ? sum : sum + (key.length + value.length) * 2;
    }, 0),
  }));
  return { areas, totalBytes: areas.reduce((sum, a) => sum + a.bytes, 0) };
}

/** 0 → "0 B", 1536 → "1.5 KB", 5242880 → "5 MB". */
export function formatBytes(bytes: number): string {
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < BYTE_UNITS.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const rounded = unit === 0 || value >= 10 ? Math.round(value) : Math.round(value * 10) / 10;
  return `${rounded} ${BYTE_UNITS[unit]}`;
}

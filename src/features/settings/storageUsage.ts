import { BYTE_UNITS } from '@config/app_settings_config';
import { USAGE_KINDS, type UsageKind } from '@config/data_config';

/** What GET /api/storage answers. */
export interface StorageStatus {
  fileStorage: 'r2' | 'disk';
  documentBytes: number;
  usage: Record<UsageKind, number>;
  limits: Record<UsageKind, { perMinute: number; perDay: number }>;
}

export interface UsageRow {
  kind: UsageKind;
  used: number;
  limit: number;
  /** Share of the daily limit in use, 0–1. */
  ratio: number;
}

/** One meter per kind of request: used in the last 24 hours against the daily limit. */
export function usageRows(status: Pick<StorageStatus, 'usage' | 'limits'>): UsageRow[] {
  return USAGE_KINDS.map((kind) => {
    const used = status.usage[kind] ?? 0;
    const limit = status.limits[kind].perDay;
    return { kind, used, limit, ratio: limit > 0 ? Math.min(1, used / limit) : 1 };
  });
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

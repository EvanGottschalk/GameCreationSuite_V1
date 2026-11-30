import type { ByteRange } from './storage/StorageService';

/**
 * Parses a single-range HTTP `Range` header (`bytes=start-end`, `bytes=start-`, `bytes=-suffix`)
 * against a file of `size` bytes. Returns undefined when there's no usable header (send the whole
 * file), or 'unsatisfiable' when the range lies outside the file (answer 416).
 */
export function parseRange(
  header: string | null,
  size: number,
): ByteRange | undefined | 'unsatisfiable' {
  if (!header) return undefined;
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match || (!match[1] && !match[2])) return undefined;
  let start: number;
  let end: number;
  if (!match[1]) {
    // Suffix: the last N bytes.
    const suffix = Number(match[2]);
    if (suffix === 0) return 'unsatisfiable';
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  }
  if (start >= size || start > end) return 'unsatisfiable';
  return { start, end };
}

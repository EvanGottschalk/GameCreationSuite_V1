/** A byte range, inclusive at both ends (as in HTTP Range headers). */
export interface ByteRange {
  start: number;
  end: number;
}

export interface StoredFile {
  body: ReadableStream<Uint8Array>;
  /** Size of the whole file. */
  size: number;
  /** The range being returned, when one was asked for. */
  range?: ByteRange;
}

/**
 * Where uploaded and generated files are kept. Keys are validated by the caller
 * (src/lib/files/fileKeys.ts). The disk version is used in development; Phase 9 adds an
 * S3-compatible version for Cloudflare R2 behind the same interface.
 */
export interface StorageService {
  /** Writes `body` under `key` and returns the number of bytes written. Replaces nothing: keys are new. */
  put(key: string, body: ReadableStream<Uint8Array>): Promise<{ size: number }>;
  /** Reads a file (or part of it). Null if it doesn't exist. */
  get(key: string, range?: ByteRange): Promise<StoredFile | null>;
  /** Size of a file, or null if it doesn't exist. */
  size(key: string): Promise<number | null>;
  /** Deletes a file. Deleting a missing file is not an error. */
  remove(key: string): Promise<void>;
}

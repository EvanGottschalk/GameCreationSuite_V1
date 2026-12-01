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

/** Where the browser sends an upload: a PUT of the file's bytes to `url` with `headers`. */
export interface SignedUpload {
  url: string;
  headers: Record<string, string>;
}

/**
 * Where uploaded and generated files are kept. Keys are validated by the caller
 * (src/lib/files/fileKeys.ts). Cloudflare R2 when its values are set (Phase 9), otherwise the
 * local disk (development and tests).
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
  /**
   * A short-lived link the browser uploads one file to directly, so large files never pass
   * through the app server. The type and exact size are part of the signature.
   */
  signUpload(key: string, mimeType: string, size: number): Promise<SignedUpload>;
  /** A short-lived download link, or null when the app server streams the file itself. */
  signDownload(key: string): Promise<string | null>;
}

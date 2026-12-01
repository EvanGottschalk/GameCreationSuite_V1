import { createReadStream, createWriteStream } from 'node:fs';
import { mkdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ReadableStream as NodeWebReadableStream } from 'node:stream/web';
import { LOCAL_UPLOAD_ROUTE, UPLOAD_TOKEN_PARAM } from '@config/data_config';
import type { ByteRange, StorageService } from './StorageService';
import { makeUploadToken } from './uploadToken';

/**
 * Files on the local disk under `root` (development and tests). Keys must already be validated; as a second
 * guard, any key that would resolve outside `root` is refused.
 */
export function createDiskStorageService(root: string): StorageService {
  const base = path.resolve(root);

  function resolve(key: string): string {
    const full = path.resolve(base, key);
    if (!full.startsWith(base + path.sep)) throw new Error('Key resolves outside storage');
    return full;
  }

  async function size(key: string): Promise<number | null> {
    try {
      const info = await stat(resolve(key));
      return info.isFile() ? info.size : null;
    } catch {
      return null;
    }
  }

  return {
    async put(key, body) {
      const target = resolve(key);
      await mkdir(path.dirname(target), { recursive: true });
      let written = 0;
      const counter = new Transform({
        transform(chunk: Buffer, _encoding, done) {
          written += chunk.length;
          done(null, chunk);
        },
      });
      try {
        await pipeline(
          Readable.fromWeb(body as NodeWebReadableStream<Uint8Array>),
          counter,
          // 'wx' fails if the file exists: keys are always new.
          createWriteStream(target, { flags: 'wx' }),
        );
      } catch (error) {
        // Clean up a partial write, but never delete a file that was already there.
        if ((error as NodeJS.ErrnoException).code !== 'EEXIST') await rm(target, { force: true });
        throw error;
      }
      return { size: written };
    },

    async get(key, range?: ByteRange) {
      const total = await size(key);
      if (total === null) return null;
      const stream = createReadStream(
        resolve(key),
        range ? { start: range.start, end: range.end } : undefined,
      );
      return {
        body: Readable.toWeb(stream) as ReadableStream<Uint8Array>,
        size: total,
        range,
      };
    },

    size,

    async remove(key) {
      await rm(resolve(key), { force: true });
    },

    async signUpload(key, mimeType, bytes) {
      const token = makeUploadToken(key, mimeType, bytes);
      return {
        url: `${LOCAL_UPLOAD_ROUTE}/${key}?${UPLOAD_TOKEN_PARAM}=${encodeURIComponent(token)}`,
        headers: { 'Content-Type': mimeType },
      };
    },

    // The app streams disk files itself (GET /api/files/<key>).
    async signDownload() {
      return null;
    },
  };
}

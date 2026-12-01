import { AwsClient } from 'aws4fetch';
import {
  R2_REGION,
  r2Endpoint,
  SIGNED_DOWNLOAD_TTL_SECONDS,
  SIGNED_UPLOAD_TTL_SECONDS,
} from '@config/data_config';
import { mimeTypeForKey } from '@/lib/files/fileKeys';
import type { StorageService } from './StorageService';

export interface R2Settings {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
}

/** Reads the R2 values from the environment, or null when any is missing. */
export function r2SettingsFromEnv(env: NodeJS.ProcessEnv = process.env): R2Settings | null {
  const settings = {
    accountId: env.R2_ACCOUNT_ID ?? '',
    accessKeyId: env.R2_ACCESS_KEY_ID ?? '',
    secretAccessKey: env.R2_SECRET_ACCESS_KEY ?? '',
    bucket: env.R2_BUCKET ?? '',
  };
  return Object.values(settings).every(Boolean) ? settings : null;
}

async function collect(body: ReadableStream<Uint8Array>): Promise<Uint8Array<ArrayBuffer>> {
  const chunks: Uint8Array[] = [];
  let total = 0;
  const reader = body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    total += value.length;
  }
  const out = new Uint8Array(new ArrayBuffer(total));
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

/**
 * Files in a Cloudflare R2 bucket through its S3-compatible API, signed with SigV4 (aws4fetch).
 * The browser uploads and downloads with signed links; the server reads files itself only when it
 * needs their bytes (reference images for providers, Claude).
 */
export function createR2StorageService(settings: R2Settings): StorageService {
  const client = new AwsClient({
    accessKeyId: settings.accessKeyId,
    secretAccessKey: settings.secretAccessKey,
    service: 's3',
    region: R2_REGION,
  });
  const base = `${r2Endpoint(settings.accountId)}/${settings.bucket}`;
  const urlFor = (key: string) => `${base}/${key.split('/').map(encodeURIComponent).join('/')}`;

  async function check(res: Response, what: string): Promise<Response> {
    if (res.ok) return res;
    const detail = await res.text().catch(() => '');
    throw new Error(`R2 ${what} failed: ${res.status} ${detail.slice(0, 200)}`);
  }

  async function presign(
    url: string,
    method: string,
    ttl: number,
    headers: Record<string, string>,
  ) {
    const signed = await client.sign(`${url}?X-Amz-Expires=${ttl}`, {
      method,
      headers,
      aws: { signQuery: true, allHeaders: true },
    });
    return signed.url;
  }

  return {
    async put(key, body) {
      const bytes = await collect(body);
      await check(
        await client.fetch(urlFor(key), {
          method: 'PUT',
          body: bytes,
          headers: { 'Content-Type': mimeTypeForKey(key) ?? 'application/octet-stream' },
        }),
        'upload',
      );
      return { size: bytes.length };
    },

    async get(key, range) {
      const res = await client.fetch(urlFor(key), {
        headers: range ? { Range: `bytes=${range.start}-${range.end}` } : {},
      });
      if (res.status === 404) return null;
      await check(res, 'download');
      const total = range
        ? Number(res.headers.get('content-range')?.split('/')[1])
        : Number(res.headers.get('content-length'));
      if (!res.body) return null;
      return { body: res.body, size: total, range };
    },

    async size(key) {
      const res = await client.fetch(urlFor(key), { method: 'HEAD' });
      if (res.status === 404) return null;
      await check(res, 'size check');
      return Number(res.headers.get('content-length'));
    },

    async remove(key) {
      const res = await client.fetch(urlFor(key), { method: 'DELETE' });
      if (res.status !== 404) await check(res, 'delete');
    },

    async signUpload(key, mimeType, size) {
      const headers = { 'Content-Type': mimeType, 'Content-Length': String(size) };
      const url = await presign(urlFor(key), 'PUT', SIGNED_UPLOAD_TTL_SECONDS, headers);
      // Browsers set Content-Length themselves; only the type is sent explicitly.
      return { url, headers: { 'Content-Type': mimeType } };
    },

    async signDownload(key) {
      return presign(urlFor(key), 'GET', SIGNED_DOWNLOAD_TTL_SECONDS, {});
    },
  };
}

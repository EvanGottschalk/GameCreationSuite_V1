import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { SIGNED_UPLOAD_TTL_SECONDS } from '@config/data_config';

// Signed upload links for the local-disk storage (development and tests), so the local upload
// route only accepts the exact file the server agreed to. The secret lives only in this server
// process, which is all the disk storage ever runs in.
const globalForToken = globalThis as unknown as { gcsUploadSecret?: Buffer };
const secret = () => (globalForToken.gcsUploadSecret ??= randomBytes(32));

export interface UploadClaim {
  key: string;
  mimeType: string;
  size: number;
  expires: number;
}

function sign(claim: UploadClaim, key: Buffer): string {
  return createHmac('sha256', key)
    .update(`${claim.key}|${claim.mimeType}|${claim.size}|${claim.expires}`)
    .digest('base64url');
}

/** `<expires>.<size>.<signature>` for an upload of `key`. */
export function makeUploadToken(
  key: string,
  mimeType: string,
  size: number,
  now = Date.now(),
  signingKey = secret(),
): string {
  const expires = Math.floor(now / 1000) + SIGNED_UPLOAD_TTL_SECONDS;
  return `${expires}.${size}.${sign({ key, mimeType, size, expires }, signingKey)}`;
}

/** The size an upload token allows for `key` and `mimeType`, or null if it's invalid or expired. */
export function checkUploadToken(
  token: string,
  key: string,
  mimeType: string,
  now = Date.now(),
  signingKey = secret(),
): number | null {
  const [expiresText, sizeText, signature] = token.split('.');
  const expires = Number(expiresText);
  const size = Number(sizeText);
  if (!Number.isInteger(expires) || !Number.isInteger(size) || !signature) return null;
  if (expires < Math.floor(now / 1000)) return null;
  const expected = Buffer.from(sign({ key, mimeType, size, expires }, signingKey));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given) ? size : null;
}

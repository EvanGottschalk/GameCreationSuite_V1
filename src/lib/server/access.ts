import {
  ACCESS_COOKIE,
  ACCESS_OPEN_PREFIXES,
  ACCESS_PASSWORD_ENV,
  ACCESS_SIGNING_LABEL,
} from '@config/data_config';

// The access password for deployed sites. Web Crypto only, so it runs in the proxy as well as in
// route handlers. The cookie holds an HMAC of a fixed label keyed by the password: it proves the
// password was entered, never contains it, and changing the password signs everyone out.

/** The configured password, or null when the site is open (local development). */
export function accessPassword(env: NodeJS.ProcessEnv = process.env): string | null {
  return env[ACCESS_PASSWORD_ENV] || null;
}

function toBase64Url(bytes: ArrayBuffer): string {
  let text = '';
  for (const byte of new Uint8Array(bytes)) text += String.fromCharCode(byte);
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** The cookie value that proves `password` was entered. */
export async function accessToken(password: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return toBase64Url(await crypto.subtle.sign('HMAC', key, encoder.encode(ACCESS_SIGNING_LABEL)));
}

/** Compares two strings in time that doesn't depend on where they differ. */
export function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** True when a path is always reachable (the unlock page, Next's files, public files). */
export function isOpenPath(pathname: string): boolean {
  return ACCESS_OPEN_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

/** True when the request carries a valid access cookie for `password`. */
export async function hasAccess(cookieValue: string | undefined, password: string) {
  return !!cookieValue && sameText(cookieValue, await accessToken(password));
}

export { ACCESS_COOKIE };

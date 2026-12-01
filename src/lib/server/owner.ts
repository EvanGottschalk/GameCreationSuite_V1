import {
  OWNER_ID,
  TEST_OWNER_COOKIE,
  TEST_OWNER_ENV,
  TEST_OWNER_PATTERN,
} from '@config/data_config';

/** Reads one cookie from a request's Cookie header. */
export function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get('cookie');
  if (!header) return null;
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

/**
 * Whose data a request reads and writes. V1 has one user, so this is always OWNER_ID, except in
 * end-to-end tests (E2E_OWNER_COOKIE=1), where a cookie gives each test its own empty database.
 */
export function ownerOf(request: Request): string {
  if (process.env[TEST_OWNER_ENV] === '1') {
    const id = readCookie(request, TEST_OWNER_COOKIE);
    if (id && TEST_OWNER_PATTERN.test(id)) return `test-${id}`;
  }
  return OWNER_ID;
}

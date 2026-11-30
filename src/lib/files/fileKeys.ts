import { UPLOAD_RULES } from '@config/assets_config';

// File keys look like `<projectId>/<uuid>.<ext>`. They're made on the server only, and every key
// that arrives in a request is checked with isValidFileKey before it touches storage, so a key can
// never point outside the storage folder.

const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;
const KEY = /^([A-Za-z0-9_-]{1,64})\/([0-9a-f-]{36})\.([a-z0-9]{2,5})$/;

export type UploadKind = keyof typeof UPLOAD_RULES;

/** Project ids that may appear in a key (UUIDs and similar). */
export function isSafeId(id: string): boolean {
  return SAFE_ID.test(id);
}

/** Ids that may name a file (UUIDs; provider job ids are UUIDs too). */
export function isFileId(id: string): boolean {
  return /^[0-9a-f-]{36}$/.test(id);
}

/** The keys a file with this id could have, one per allowed extension of `kind`. */
export function possibleKeys(projectId: string, id: string, kind: UploadKind): string[] {
  return Object.values(UPLOAD_RULES[kind].types).map((ext) => `${projectId}/${id}.${ext}`);
}

/** Which upload kind a MIME type belongs to, if it's allowed. */
export function uploadKindFor(mimeType: string): UploadKind | null {
  for (const kind of Object.keys(UPLOAD_RULES) as UploadKind[]) {
    if (mimeType in UPLOAD_RULES[kind].types) return kind;
  }
  return null;
}

/** Allowed extension → MIME type. */
const MIME_BY_EXTENSION: Record<string, string> = Object.fromEntries(
  Object.values(UPLOAD_RULES).flatMap((rule) =>
    Object.entries(rule.types).map(([mime, ext]) => [ext, mime]),
  ),
);

export function makeFileKey(projectId: string, id: string, mimeType: string): string {
  const kind = uploadKindFor(mimeType);
  if (!kind || !isSafeId(projectId)) throw new Error('Invalid file key input');
  return `${projectId}/${id}.${UPLOAD_RULES[kind].types[mimeType]}`;
}

export function isValidFileKey(key: string): boolean {
  const match = KEY.exec(key);
  return !!match && match[3] in MIME_BY_EXTENSION;
}

/** MIME type of a valid key, from its extension. */
export function mimeTypeForKey(key: string): string | null {
  const ext = key.split('.').pop() ?? '';
  return MIME_BY_EXTENSION[ext] ?? null;
}

/** The project a key belongs to. */
export function projectIdOfKey(key: string): string | null {
  return KEY.exec(key)?.[1] ?? null;
}

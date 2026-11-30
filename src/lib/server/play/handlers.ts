import { PLAY_ERRORS } from '@config/game_config';
import { fileUrl } from '@/lib/files/fileClient';
import { isSafeId, isValidFileKey, mimeTypeForKey, projectIdOfKey } from '@/lib/files/fileKeys';
import { gameManifestSchema, type GameManifest } from '@/lib/game/manifest';
import type { ManifestStore } from './manifestStore';

// The work behind PUT /api/play/<projectId>/manifest and GET /play/<projectId>/manifest.json.
// The store is passed in, so these are unit-tested with a fake.

type Answer<T> = { status: number; body: T | { error: string } | null };
const fail = (status: number, error: string) => ({ status, body: { error } });

/**
 * Checks and stores a project's manifest. Every asset must be an image file of this project, served
 * from the app's own file route, so a manifest can't point the game anywhere else.
 */
export async function handlePutManifest(
  projectId: string,
  raw: unknown,
  store: ManifestStore,
): Promise<Answer<null>> {
  if (!isSafeId(projectId)) return fail(400, PLAY_ERRORS.badRequest);
  const parsed = gameManifestSchema.safeParse(raw);
  if (!parsed.success || parsed.data.project.id !== projectId) {
    return fail(400, PLAY_ERRORS.badRequest);
  }
  for (const asset of parsed.data.assets) {
    const ok =
      isValidFileKey(asset.fileKey) &&
      projectIdOfKey(asset.fileKey) === projectId &&
      mimeTypeForKey(asset.fileKey)?.startsWith('image/') &&
      asset.url === fileUrl(asset.fileKey);
    if (!ok) return fail(400, PLAY_ERRORS.badRequest);
  }
  try {
    await store.put(projectId, JSON.stringify(parsed.data));
  } catch {
    return fail(500, PLAY_ERRORS.saveFailed);
  }
  return { status: 204, body: null };
}

/** The stored manifest, or 404 if the project's game hasn't been built yet. */
export async function handleGetManifest(
  projectId: string,
  store: ManifestStore,
): Promise<Answer<GameManifest>> {
  if (!isSafeId(projectId)) return fail(400, PLAY_ERRORS.badRequest);
  const json = await store.get(projectId);
  if (!json) return fail(404, PLAY_ERRORS.notBuilt);
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return fail(404, PLAY_ERRORS.notBuilt);
  }
  const parsed = gameManifestSchema.safeParse(raw);
  return parsed.success ? { status: 200, body: parsed.data } : fail(404, PLAY_ERRORS.notBuilt);
}

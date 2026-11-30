import { z } from 'zod';
import { ASSET_LIMITS } from '@config/assets_config';
import { MANIFEST_ASSETS_MAX, MANIFEST_VERSION } from '@config/game_config';
import {
  GAME_TYPE_IDS,
  PLATFORM_FOCUS_IDS,
  UI_PROFILE_DEFAULTS,
  type UiProfiles,
} from '@config/game_platform_config';
import { PROJECT_LIMITS } from '@config/projects_config';
import { fileUrl } from '@/lib/files/fileClient';
import type { Asset } from '@/lib/schemas/asset';
import { desktopProfileSchema, mobileProfileSchema, type Project } from '@/lib/schemas/project';

// The game's asset manifest: what a running game needs to know about its project. Built in the
// browser (asset records live there until Phase 9), written to the server, and read by the game at
// /play/<projectId>/manifest.json. Pure, so it's unit-tested.

export const manifestAssetSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(ASSET_LIMITS.nameMax),
  /** Category id (built-in or custom); the template decides what each category does. */
  category: z.string().min(1),
  /** Same-origin file URL (/api/files/<key>). */
  url: z.string().min(1),
  /** The file key, so the server can check it belongs to the project. */
  fileKey: z.string().min(1),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  generated: z.boolean(),
});
export type ManifestAsset = z.infer<typeof manifestAssetSchema>;

export const gameManifestSchema = z.object({
  version: z.literal(MANIFEST_VERSION),
  project: z.object({
    id: z.string().min(1),
    name: z.string().min(1).max(PROJECT_LIMITS.nameMax),
    gameType: z.enum(GAME_TYPE_IDS),
    platformFocus: z.enum(PLATFORM_FOCUS_IDS),
  }),
  profiles: z.object({ mobile: mobileProfileSchema, desktop: desktopProfileSchema }),
  /** Best first: generated before uploaded, then newest first. */
  assets: z.array(manifestAssetSchema).max(MANIFEST_ASSETS_MAX),
  /** Changes whenever the content changes (a signature, not a time). */
  revision: z.string(),
});
export type GameManifest = z.infer<typeof gameManifestSchema>;

/** The project's UI profiles: its own choices over the defaults for its Platform Focus. */
export function resolveProfiles(project: Pick<Project, 'platformFocus' | 'settings'>): UiProfiles {
  const defaults = UI_PROFILE_DEFAULTS[project.platformFocus];
  const own = project.settings.gameProfiles ?? { mobile: {}, desktop: {} };
  return {
    mobile: { ...defaults.mobile, ...own.mobile },
    desktop: { ...defaults.desktop, ...own.desktop },
  };
}

/** A short, stable hash of a string (FNV-1a), for the manifest's revision. */
function hash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

/**
 * The manifest for a project: its game-purpose images that have a category, best first
 * (generated before uploaded, then newest). Notes, videos, promos, and uncategorized images are
 * left out.
 */
export function buildManifest(project: Project, assets: Asset[]): GameManifest {
  const usable = assets
    .filter(
      (a) =>
        a.projectId === project.id &&
        a.purpose === 'game' &&
        a.kind === 'image' &&
        !!a.file &&
        !!a.categoryId,
    )
    .sort(
      (a, b) =>
        Number(b.source === 'generated') - Number(a.source === 'generated') ||
        b.createdAt.localeCompare(a.createdAt),
    )
    .slice(0, MANIFEST_ASSETS_MAX)
    .map((a): ManifestAsset => ({
      id: a.id,
      name: a.name,
      category: a.categoryId!,
      url: fileUrl(a.file!.key),
      fileKey: a.file!.key,
      ...(a.file!.width ? { width: a.file!.width } : {}),
      ...(a.file!.height ? { height: a.file!.height } : {}),
      generated: a.source === 'generated',
    }));
  const body = {
    version: MANIFEST_VERSION,
    project: {
      id: project.id,
      name: project.name,
      gameType: project.gameType,
      platformFocus: project.platformFocus,
    },
    profiles: resolveProfiles(project),
    assets: usable,
  } as const;
  return { ...body, revision: hash(JSON.stringify(body)) };
}

/** The assets of one category, best first. */
export function assetsIn(manifest: GameManifest, category: string): ManifestAsset[] {
  return manifest.assets.filter((a) => a.category === category);
}

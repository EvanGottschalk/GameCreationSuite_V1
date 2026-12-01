import { zipSync, strToU8 } from 'fflate';
import {
  APPLE_TOUCH_ICON,
  CAPACITOR,
  EXPORT_ERRORS,
  exportFileName,
  gameRuntimeUrl,
  MASKABLE_SAFE_ZONE,
  PWA_ICONS,
} from '@config/export_config';
import { coverCrop } from '@/features/promo/adLayout';
import { canvasBlob, downloadBlob, loadImage } from '@/features/promo/drawAd';
import { templateIdFor } from '@/game/registry';
import { fileUrl } from '@/lib/files/fileClient';
import { nativeProjectFiles, webBundleFiles, type BundleFiles } from '@/lib/export/bundle';
import { buildManifest } from '@/lib/game/manifest';
import type { Asset } from '@/lib/schemas/asset';
import type { ExportSettings, Project } from '@/lib/schemas/project';

// Builds an export in the browser (asset records live here until Phase 9): fetches the game
// runtime and asset files, draws the icons and splash on a canvas, zips everything, and downloads
// it. The bundle layout itself is pure (src/lib/export/bundle.ts).

async function bytes(url: string, error: string): Promise<Uint8Array> {
  const res = await fetch(url).catch(() => null);
  if (!res?.ok) throw new Error(error);
  return new Uint8Array(await res.arrayBuffer());
}

async function png(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  return new Uint8Array(await (await canvasBlob(canvas, 'image/png')).arrayBuffer());
}

/**
 * A square PNG of `size` px: the image covering the square (inset to `inset` of it, on the
 * background color), or the background color alone when there's no image.
 */
async function square(
  image: HTMLImageElement | null,
  size: number,
  background: string,
  inset = 1,
): Promise<Uint8Array> {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, size, size);
  if (image) {
    const inner = size * inset;
    const offset = (size - inner) / 2;
    const c = coverCrop(image.naturalWidth, image.naturalHeight, inner, inner);
    ctx.drawImage(image, c.sx, c.sy, c.sw, c.sh, offset, offset, inner, inner);
  }
  return png(canvas);
}

async function assetImage(asset: Asset | undefined): Promise<HTMLImageElement | null> {
  if (!asset?.file) return null;
  try {
    return await loadImage(fileUrl(asset.file.key));
  } catch {
    throw new Error(EXPORT_ERRORS.image(asset.name));
  }
}

export interface ExportRequest {
  kind: 'web' | 'native';
  project: Project;
  settings: ExportSettings;
  /** The project's assets. */
  assets: Asset[];
}

/** Builds the bundle's files (exported for tests that unzip it). */
export async function buildExportFiles(req: ExportRequest): Promise<BundleFiles> {
  const templateId = templateIdFor(req.project.gameType);
  if (!templateId) throw new Error(EXPORT_ERRORS.runtime);
  const runtimeRes = await fetch(gameRuntimeUrl(templateId)).catch(() => null);
  if (!runtimeRes?.ok) throw new Error(EXPORT_ERRORS.runtime);
  const runtime = await runtimeRes.text();

  const manifest = buildManifest(req.project, req.assets);
  const assetFiles: Record<string, Uint8Array> = {};
  for (const a of manifest.assets) {
    assetFiles[a.fileKey] = await bytes(fileUrl(a.fileKey), EXPORT_ERRORS.file(a.name));
  }

  const byId = new Map(req.assets.map((a) => [a.id, a]));
  const s = req.settings;
  const icon = await assetImage(s.iconAssetId ? byId.get(s.iconAssetId) : undefined);
  const bg = s.backgroundColor;
  const icons: Record<string, Uint8Array> = {};
  const input = { settings: s, manifest, runtime, assetFiles, icons };

  if (req.kind === 'web') {
    for (const i of PWA_ICONS) {
      const inset = i.purpose === 'maskable' ? MASKABLE_SAFE_ZONE : 1;
      icons[i.file] = await square(icon, i.size, bg, inset);
    }
    icons[APPLE_TOUCH_ICON.file] = await square(icon, APPLE_TOUCH_ICON.size, bg);
    return webBundleFiles(input);
  }
  const splash = await assetImage(s.splashAssetId ? byId.get(s.splashAssetId) : undefined);
  return nativeProjectFiles({
    ...input,
    capacitorIcon: await square(icon, CAPACITOR.iconSize, bg),
    capacitorSplash: await square(splash, CAPACITOR.splashSize, bg),
  });
}

/** Zips the files, inside a folder named after the zip. */
export function zipFiles(files: BundleFiles, folder: string): Uint8Array {
  const entries: Record<string, Uint8Array> = {};
  for (const [path, data] of Object.entries(files)) {
    entries[`${folder}/${path}`] = typeof data === 'string' ? strToU8(data) : data;
  }
  return zipSync(entries, { level: 6 });
}

/** Builds, zips, and downloads an export. Returns the file name. */
export async function runExport(req: ExportRequest): Promise<string> {
  const files = await buildExportFiles(req);
  const name = exportFileName(req.settings.appName, req.kind);
  const zip = zipFiles(files, name.replace(/\.zip$/, ''));
  downloadBlob(new Blob([zip as BlobPart], { type: 'application/zip' }), name);
  return name;
}

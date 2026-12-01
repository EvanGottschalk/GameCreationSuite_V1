import { ASSET_LIMITS } from '@config/assets_config';
import { CAPTURE_SIZES, EXPORT_TEXT, EXPORT_TOAST_TEXT } from '@config/export_config';
import { useAssetStore } from '@/features/assets/assetStore';
import { canvasBlob } from '@/features/promo/drawAd';
import type { PlayWindow } from '@/game/types';
import { uploadFile } from '@/lib/files/fileClient';
import type { Asset } from '@/lib/schemas/asset';

/** Where `w`×`h` sits inside `W`×`H`, whole and centered (letterboxed). */
export function containRect(w: number, h: number, W: number, H: number) {
  const scale = Math.min(W / w, H / h);
  const dw = w * scale;
  const dh = h * scale;
  return { dx: (W - dw) / 2, dy: (H - dh) / 2, dw, dh };
}

/**
 * Captures the running game in a preview frame and saves it at each store's screenshot size
 * (turned for landscape), as Promotional "Store listing art" assets the export checklist counts.
 * The whole frame is kept; any spare space is filled with the export background color.
 */
export async function captureStoreScreenshots(options: {
  frame: HTMLIFrameElement;
  projectId: string;
  landscape: boolean;
  background: string;
}): Promise<Asset[]> {
  const snapshot = (options.frame.contentWindow as PlayWindow | null)?.gcsSnapshot;
  if (!snapshot) throw new Error(EXPORT_TOAST_TEXT.captureFailed);
  const image = await snapshot();
  const saved: Asset[] = [];
  for (const size of CAPTURE_SIZES) {
    const W = options.landscape ? size.height : size.width;
    const H = options.landscape ? size.width : size.height;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = options.background;
    ctx.fillRect(0, 0, W, H);
    const r = containRect(image.naturalWidth, image.naturalHeight, W, H);
    ctx.drawImage(image, r.dx, r.dy, r.dw, r.dh);
    const name = EXPORT_TEXT.captureName(size.label).slice(0, ASSET_LIMITS.nameMax);
    const file = new File([await canvasBlob(canvas, 'image/png')], `${name}.png`, {
      type: 'image/png',
    });
    const ref = await uploadFile(options.projectId, file);
    saved.push(
      await useAssetStore.getState().addGenerated({
        projectId: options.projectId,
        name,
        description: '',
        purpose: 'promo',
        categoryId: null,
        promoType: 'store_art',
        tags: [],
        kind: 'image',
        text: null,
        file: { ...ref, width: W, height: H },
        source: 'generated',
        lineage: { inputAssetIds: [] },
        onReferenceBoard: false,
        pinnedReferenceIds: [],
      }),
    );
  }
  return saved;
}

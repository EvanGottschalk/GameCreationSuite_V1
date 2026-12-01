import { IMAGE_CROSS_ORIGIN } from '@config/assets_config';
import { AD_FONT_VARS, AD_FONT_WEIGHTS } from '@config/promo_config';
import { coverCrop, planAd, type AdFonts } from './adLayout';
import type { AdLayoutId, AdThemeId } from '@config/promo_config';
import type { AdText } from '@/lib/schemas/generation';

// Draws an ad on a canvas (browser only). The preview and the export use the same drawing at the
// format's full size; the preview is scaled down with CSS.

/** The app's fonts (from CSS variables), loaded so the canvas can use them. */
export async function loadAdFonts(): Promise<AdFonts> {
  const style = getComputedStyle(document.documentElement);
  const fonts = {
    display: style.getPropertyValue(AD_FONT_VARS.display).trim() || 'sans-serif',
    body: style.getPropertyValue(AD_FONT_VARS.body).trim() || 'sans-serif',
  };
  await Promise.all(
    [
      `${AD_FONT_WEIGHTS.headline} 32px ${fonts.display}`,
      `${AD_FONT_WEIGHTS.subline} 32px ${fonts.body}`,
      `${AD_FONT_WEIGHTS.button} 32px ${fonts.body}`,
    ].map((f) => document.fonts?.load(f).catch(() => undefined)),
  );
  return fonts;
}

/** Loads an image with CORS (it may redirect to R2), so the canvas can be exported. */
export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = IMAGE_CROSS_ORIGIN;
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(src));
    img.src = src;
  });
}

export function drawAd(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  opts: {
    width: number;
    height: number;
    layout: AdLayoutId;
    theme: AdThemeId;
    text: AdText;
    fonts: AdFonts;
  },
): void {
  const { width: W, height: H } = opts;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const crop = coverCrop(image.naturalWidth, image.naturalHeight, W, H);
  ctx.drawImage(image, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, W, H);

  const items = planAd({
    ...opts,
    measure: (text, font) => {
      ctx.font = font;
      return ctx.measureText(text).width;
    },
  });
  ctx.textAlign = 'center';
  for (const item of items) {
    if (item.kind === 'shade') {
      const g =
        item.from === 'top'
          ? ctx.createLinearGradient(0, item.y0, 0, item.y1)
          : ctx.createLinearGradient(0, item.y1, 0, item.y0);
      if (item.from === 'middle') {
        g.addColorStop(0, 'transparent');
        g.addColorStop(0.5, item.color);
        g.addColorStop(1, 'transparent');
      } else {
        g.addColorStop(0, item.color);
        g.addColorStop(1, 'transparent');
      }
      ctx.fillStyle = g;
      ctx.fillRect(0, item.y0, W, item.y1 - item.y0);
    } else if (item.kind === 'text') {
      ctx.font = item.font;
      ctx.fillStyle = item.color;
      ctx.fillText(item.text, item.x, item.y);
    } else {
      ctx.fillStyle = item.color;
      ctx.beginPath();
      ctx.roundRect(item.x, item.y, item.width, item.height, item.radius);
      ctx.fill();
      ctx.font = item.label.font;
      ctx.fillStyle = item.label.color;
      ctx.fillText(item.label.text, item.label.x, item.label.y);
    }
  }
}

/** The canvas as a file of `mimeType`. */
export function canvasBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality?: number,
): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error(mimeType))),
      mimeType,
      quality,
    ),
  );
}

/** Saves a file through the browser's download. */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

import {
  AD_FONT_WEIGHTS,
  AD_THEMES,
  AD_TYPE_SCALE,
  type AdLayoutId,
  type AdThemeId,
} from '@config/promo_config';
import type { AdText } from '@/lib/schemas/generation';

// The Ad Composer's layout: where the image, shade, text, and button go. Pure (text is measured
// through a function), so it's unit-tested and the preview and the export are drawn the same way.

export interface AdFonts {
  display: string;
  body: string;
}

/** Measures text in a CSS font (canvas `measureText` in the browser). */
export type Measure = (text: string, font: string) => number;

export type AdItem =
  | { kind: 'shade'; y0: number; y1: number; from: 'top' | 'bottom' | 'middle'; color: string }
  | { kind: 'text'; text: string; x: number; y: number; font: string; color: string }
  | {
      kind: 'button';
      x: number;
      y: number;
      width: number;
      height: number;
      radius: number;
      color: string;
      label: { text: string; x: number; y: number; font: string; color: string };
    };

/** The part of a `w`×`h` image that fills a `W`×`H` frame (centered crop, like `object-fit: cover`). */
export function coverCrop(w: number, h: number, W: number, H: number) {
  const scale = Math.max(W / w, H / h);
  const sw = W / scale;
  const sh = H / scale;
  return { sx: (w - sw) / 2, sy: (h - sh) / 2, sw, sh };
}

/** Splits text into lines no wider than `max`. A single word wider than `max` keeps its own line. */
export function wrapLines(text: string, font: string, max: number, measure: Measure): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (line && measure(next, font) > max) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

const font = (weight: number, size: number, family: string) => `${weight} ${size}px ${family}`;

/**
 * Everything drawn over the image, top to bottom, for a `width`×`height` ad. Text is centered and
 * wraps within the margins; empty fields are left out.
 */
export function planAd(opts: {
  width: number;
  height: number;
  layout: AdLayoutId;
  theme: AdThemeId;
  text: AdText;
  fonts: AdFonts;
  measure: Measure;
}): AdItem[] {
  const { width: W, height: H, layout, text, fonts, measure } = opts;
  const theme = AD_THEMES[opts.theme];
  const s = AD_TYPE_SCALE;
  const side = Math.min(W, H);
  const margin = side * s.margin;
  const maxWidth = W - margin * 2;
  const cx = W / 2;

  const headSize = side * s.headline;
  const subSize = side * s.subline;
  const btnSize = side * s.button;
  const headFont = font(AD_FONT_WEIGHTS.headline, headSize, fonts.display);
  const subFont = font(AD_FONT_WEIGHTS.subline, subSize, fonts.body);
  const btnFont = font(AD_FONT_WEIGHTS.button, btnSize, fonts.body);

  // Blocks of lines (headline, subline) and the button, each with its height.
  const lineBlock = (value: string, f: string, size: number) => {
    const lines = value.trim() ? wrapLines(value, f, maxWidth, measure) : [];
    const step = size * (1 + s.lineGap);
    return { lines, font: f, size, step, height: lines.length ? lines.length * step : 0 };
  };
  const head = lineBlock(text.headline, headFont, headSize);
  const sub = lineBlock(text.subline, subFont, subSize);
  const cta = text.cta.trim();
  const btnHeight = cta ? btnSize + btnSize * s.buttonPadY * 2 : 0;
  const gap = side * s.margin * 0.35;

  const items: AdItem[] = [];
  const shadeH = H * s.shadeShare;
  if (layout === 'top' || layout === 'split') {
    items.push({ kind: 'shade', y0: 0, y1: shadeH, from: 'top', color: theme.shade });
  }
  if (layout === 'bottom' || layout === 'split') {
    items.push({ kind: 'shade', y0: H - shadeH, y1: H, from: 'bottom', color: theme.shade });
  }
  if (layout === 'center') {
    items.push({ kind: 'shade', y0: H * 0.2, y1: H * 0.8, from: 'middle', color: theme.shade });
  }

  const linesAt = (block: ReturnType<typeof lineBlock>, top: number) =>
    block.lines.forEach((line, i) =>
      items.push({
        kind: 'text',
        text: line,
        x: cx,
        // Baseline: the line's top plus its font size.
        y: top + i * block.step + block.size,
        font: block.font,
        color: theme.text,
      }),
    );
  const buttonAt = (top: number) => {
    if (!cta) return;
    const labelWidth = measure(cta, btnFont);
    const w = Math.min(maxWidth, labelWidth + btnSize * s.buttonPadX * 2);
    items.push({
      kind: 'button',
      x: cx - w / 2,
      y: top,
      width: w,
      height: btnHeight,
      radius: btnHeight * s.buttonRadius,
      color: theme.button,
      label: {
        text: cta,
        x: cx,
        y: top + btnHeight / 2 + btnSize * 0.35,
        font: btnFont,
        color: theme.buttonText,
      },
    });
  };

  // Heights with gaps between the parts that are present.
  const stack = (parts: number[]) => {
    const present = parts.filter((h) => h > 0);
    return present.reduce((a, b) => a + b, 0) + gap * Math.max(0, present.length - 1);
  };
  const place = (top: number, withButton: boolean) => {
    let y = top;
    linesAt(head, y);
    if (head.height) y += head.height + gap;
    linesAt(sub, y);
    if (sub.height) y += sub.height + gap;
    if (withButton) buttonAt(y);
  };

  if (layout === 'top') place(margin, true);
  else if (layout === 'bottom')
    place(H - margin - stack([head.height, sub.height, btnHeight]), true);
  else if (layout === 'center') place((H - stack([head.height, sub.height, btnHeight])) / 2, true);
  else {
    place(margin, false);
    buttonAt(H - margin - btnHeight);
  }
  return items;
}

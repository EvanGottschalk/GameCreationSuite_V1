import sharp from 'sharp';

// Server-side image helpers (sharp). Used by the Cloudflare adapter, whose FLUX.2 models only
// accept small reference images, and to read the size of images that arrive as bytes.

/** Shrinks an image to fit within `maxSide`×`maxSide` (never enlarges) and encodes it as PNG. */
export async function fitWithin(
  data: Uint8Array,
  maxSide: number,
): Promise<{ data: Uint8Array; mimeType: string }> {
  const png = await sharp(data)
    .resize({ width: maxSide, height: maxSide, fit: 'inside', withoutEnlargement: true })
    .png()
    .toBuffer();
  return { data: new Uint8Array(png), mimeType: 'image/png' };
}

/** An image's width and height, or nothing if it can't be read. */
export async function imageSize(data: Uint8Array): Promise<{ width?: number; height?: number }> {
  try {
    const { width, height } = await sharp(data).metadata();
    return { width, height };
  } catch {
    return {};
  }
}

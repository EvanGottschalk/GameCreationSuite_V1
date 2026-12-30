import {
  LOGO_COLORS,
  LOGO_CONTROLLER_TRANSFORM,
  LOGO_GRADIENT_ID,
  LOGO_SHAPES,
  LOGO_TILE_RADIUS,
  LOGO_VIEWBOX,
} from '@config/brand_config';

/**
 * The logo as an SVG document: a game controller on a violet gradient tile.
 * `rounded: false` fills the whole square (for icons the platform rounds itself).
 */
export function buildLogoSvg({ rounded = true }: { rounded?: boolean } = {}): string {
  const c = LOGO_COLORS;
  const s = LOGO_SHAPES;
  const size = LOGO_VIEWBOX;
  const pills = s.pills
    .map(
      (p) =>
        `<rect x="${p.x}" y="${p.y}" width="${p.width}" height="${p.height}" rx="${s.pillRadius}" fill="${c.detail}"/>`,
    )
    .join('');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">` +
    `<defs><linearGradient id="${LOGO_GRADIENT_ID}" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0" stop-color="${c.tileFrom}"/><stop offset="1" stop-color="${c.tileTo}"/>` +
    `</linearGradient></defs>` +
    `<rect width="${size}" height="${size}" rx="${rounded ? LOGO_TILE_RADIUS : 0}" fill="url(#${LOGO_GRADIENT_ID})"/>` +
    `<g transform="${LOGO_CONTROLLER_TRANSFORM}">` +
    `<path d="${s.body}" fill="${c.body}"/>` +
    `<path d="${s.dpad}" fill="${c.detail}"/>` +
    pills +
    `<circle cx="${s.goButton.cx}" cy="${s.goButton.cy}" r="${s.buttonRadius}" fill="${c.signal}"/>` +
    `<circle cx="${s.otherButton.cx}" cy="${s.otherButton.cy}" r="${s.buttonRadius}" fill="${c.detail}"/>` +
    `</g></svg>`
  );
}

/** The logo as a data: URL (for <img>, e.g. inside ImageResponse). */
export function logoDataUrl(options?: { rounded?: boolean }): string {
  return `data:image/svg+xml;base64,${Buffer.from(buildLogoSvg(options)).toString('base64')}`;
}

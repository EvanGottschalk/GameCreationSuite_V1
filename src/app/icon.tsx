import { LOGO_VIEWBOX } from '@config/brand_config';
import { buildLogoSvg } from '@/lib/brand/logoSvg';

// The browser tab icon: the logo as SVG, so it stays sharp at every size. Next.js adds the
// <link rel="icon"> tag from this file.
export const contentType = 'image/svg+xml';
export const size = { width: LOGO_VIEWBOX, height: LOGO_VIEWBOX };

export default function Icon() {
  return new Response(buildLogoSvg(), { headers: { 'Content-Type': contentType } });
}

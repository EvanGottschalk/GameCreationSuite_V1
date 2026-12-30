import { ImageResponse } from 'next/og';
import { APPLE_ICON_SIZE } from '@config/brand_config';
import { logoDataUrl } from '@/lib/brand/logoSvg';

// The home-screen icon on iPhone and iPad (PNG, which iOS requires). iOS rounds the corners.
export const contentType = 'image/png';
export const size = { width: APPLE_ICON_SIZE, height: APPLE_ICON_SIZE };

export default function AppleIcon() {
  return new ImageResponse(
    // eslint-disable-next-line @next/next/no-img-element -- rendered to a PNG, not a page
    <img
      src={logoDataUrl({ rounded: false })}
      width={APPLE_ICON_SIZE}
      height={APPLE_ICON_SIZE}
      alt=""
    />,
    size,
  );
}

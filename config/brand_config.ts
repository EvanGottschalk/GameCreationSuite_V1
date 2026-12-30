// The GameCreationSuite logo: a game controller on a violet tile. Built as SVG by
// src/lib/brand/logoSvg.ts and served as the browser tab icon (src/app/icon.tsx) and the
// home-screen icon (src/app/apple-icon.tsx). Colors come from the dark theme, so the logo matches
// the app: violet = brand, green = the one "go" button.
import { THEME_COLORS } from './theme_config';

const dark = THEME_COLORS.dark;

export const LOGO_COLORS = {
  tileFrom: dark['accent-strong'], // Tile gradient, top left
  tileTo: THEME_COLORS.light['accent-strong'], // Tile gradient, bottom right (deeper violet)
  body: dark.fg, // The controller
  detail: dark['accent-contrast'], // D-pad, start/select, second button
  signal: dark.signal, // The green "go" button
};

// Drawing, on a 64×64 canvas.
export const LOGO_VIEWBOX = 64;
export const LOGO_TILE_RADIUS = 15; // Rounded tile for the tab icon
export const LOGO_GRADIENT_ID = 'gcs-logo-tile';
// The controller is drawn around (32, 36.5), then centered and sized to nearly fill the tile, so
// it still reads at 16px.
export const LOGO_CONTROLLER_TRANSFORM = 'translate(32 33.5) scale(0.98) translate(-32 -36.5)';
export const LOGO_SHAPES = {
  // Body with two grips, symmetric around x = 32.
  body:
    'M20 22h24c6 0 9.5 3.5 11 9l3 11.5c1.3 5-1.7 8.5-5.5 8.5c-2.6 0-4.4-1.4-5.8-3.6l-2.7-4.4' +
    'h-24l-2.7 4.4c-1.4 2.2-3.2 3.6-5.8 3.6c-3.8 0-6.8-3.5-5.5-8.5l3-11.5c1.5-5.5 5-9 11-9z',
  dpad: 'M16.5 27h4v3.5h3.5v4h-3.5v3.5h-4v-3.5h-3.5v-4h3.5z',
  // Start and select: two small pills between the D-pad and the buttons.
  pills: [
    { x: 26.5, y: 29, width: 4.5, height: 2.2 },
    { x: 33, y: 29, width: 4.5, height: 2.2 },
  ],
  pillRadius: 1.1,
  buttonRadius: 3,
  goButton: { cx: 46.5, cy: 29.5 }, // Green
  otherButton: { cx: 50.5, cy: 35 },
};

// Home-screen icon (iOS rounds the corners itself, so that version fills the square).
export const APPLE_ICON_SIZE = 180;

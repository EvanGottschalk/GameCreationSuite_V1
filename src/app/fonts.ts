// next/font requires literal options here, so this file is a documented exception to the config
// paradigm (see config/theme_config.ts). Variable names are mapped in src/app/globals.css.
import { Instrument_Sans, Sora } from 'next/font/google';

export const displayFont = Sora({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-display-face',
  display: 'swap',
});

export const bodyFont = Instrument_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-body-face',
  display: 'swap',
});

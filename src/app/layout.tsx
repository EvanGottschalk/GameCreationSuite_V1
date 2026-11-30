import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import {
  SITE_DESCRIPTION,
  SITE_KEYWORDS,
  SITE_NAME,
  SITE_TITLE,
  SITE_TITLE_TEMPLATE,
  SITE_URL,
} from '@config/site_metadata';
import { AppChrome } from '@/components/shell/AppChrome';
import { UiSync } from '@/components/shell/UiSync';
import { ToastViewport } from '@/components/ui/Toast';
import { cn } from '@/lib/cn';
import { buildThemeCss } from '@/lib/theme/buildThemeCss';
import { buildThemeInitScript } from '@/lib/theme/themeInitScript';
import { bodyFont, displayFont } from './fonts';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_TITLE, template: SITE_TITLE_TEMPLATE },
  description: SITE_DESCRIPTION,
  keywords: SITE_KEYWORDS,
  applicationName: SITE_NAME,
  openGraph: {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    siteName: SITE_NAME,
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
};

const themeCss = buildThemeCss();
const themeInitScript = buildThemeInitScript();

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The pre-paint script sets data-theme / data-nav before React hydrates.
    <html
      lang="en"
      suppressHydrationWarning
      className={cn(displayFont.variable, bodyFont.variable)}
    >
      <head>
        <style dangerouslySetInnerHTML={{ __html: themeCss }} />
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <UiSync />
        <AppChrome>{children}</AppChrome>
        <ToastViewport />
      </body>
    </html>
  );
}

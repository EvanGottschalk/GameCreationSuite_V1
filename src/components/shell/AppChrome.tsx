'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { BARE_ROUTE_PREFIXES } from '@config/routes_config';
import { MAIN_CONTENT_ID, SHELL_TEXT } from '@config/ui_config';
import { cn } from '@/lib/cn';
import { NavRail } from './NavRail';
import { REGION_PROPS, useRegionCycling } from './useRegionCycling';

/** The nav rail and main area around every page, except bare pages (the running game). */
export function AppChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? '';
  useRegionCycling();
  if (BARE_ROUTE_PREFIXES.some((p) => pathname.startsWith(p))) return <>{children}</>;
  return (
    // On phones the rail is a bottom bar (column-reverse keeps it first for keyboard users).
    <div className="flex h-dvh overflow-hidden max-sm:flex-col-reverse">
      <a
        href={`#${MAIN_CONTENT_ID}`}
        className={cn(
          'fixed top-2 left-2 z-[70] -translate-y-16 rounded-control bg-accent px-3 py-2 text-sm font-medium text-accent-contrast',
          'transition-transform duration-fast focus-visible:translate-y-0',
        )}
      >
        {SHELL_TEXT.skipToContent}
      </a>
      <NavRail />
      <main
        id={MAIN_CONTENT_ID}
        tabIndex={-1}
        {...REGION_PROPS}
        className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden outline-none"
      >
        {children}
      </main>
    </div>
  );
}

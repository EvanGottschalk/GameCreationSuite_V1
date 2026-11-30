'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { BARE_ROUTE_PREFIXES } from '@config/routes_config';
import { NavRail } from './NavRail';

/** The nav rail and main area around every page, except bare pages (the running game). */
export function AppChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? '';
  if (BARE_ROUTE_PREFIXES.some((p) => pathname.startsWith(p))) return <>{children}</>;
  return (
    <div className="flex h-dvh overflow-hidden">
      <NavRail />
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden">{children}</main>
    </div>
  );
}

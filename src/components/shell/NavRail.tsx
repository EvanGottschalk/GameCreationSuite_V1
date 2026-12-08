'use client';

import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { NAV_ITEMS } from '@config/routes_config';
import { NAV_RAIL_TEXT, SHELL } from '@config/ui_config';
import { cn } from '@/lib/cn';
import { useUiStore } from '@/stores/uiStore';
import { NAV_ICONS } from './navIcons';
import { ThemeSwitcher } from './ThemeSwitcher';
import { REGION_PROPS } from './useRegionCycling';

/**
 * Left column with the main sections. Its active marker (the green-to-violet signal bar) is the
 * one bold element in the shell. Collapses to icons via the `rail-compact` variant, which follows
 * the `data-nav` attribute on <html> and small screens. On phones (below `sm`) it becomes a bottom
 * tab bar with labels under the icons; the theme switcher is then in Settings → Appearance only.
 * (`!` overrides the rail-compact styles, which also match on phones.)
 */
export function NavRail() {
  const pathname = usePathname();
  const navCollapsed = useUiStore((s) => s.navCollapsed);
  const toggleNav = useUiStore((s) => s.toggleNav);
  const ToggleIcon = navCollapsed ? PanelLeftOpen : PanelLeftClose;
  const toggleLabel = navCollapsed ? NAV_RAIL_TEXT.expand : NAV_RAIL_TEXT.collapse;

  return (
    <aside
      {...REGION_PROPS}
      className={cn(
        'flex h-full w-rail shrink-0 flex-col border-r border-line bg-surface',
        'transition-[width] duration-base rail-compact:w-rail-collapsed',
        'max-sm:h-auto max-sm:w-full! max-sm:border-t max-sm:border-r-0 max-sm:pb-[env(safe-area-inset-bottom)]',
      )}
    >
      <div className="flex h-topbar items-center px-4 rail-compact:justify-center rail-compact:px-0 max-sm:hidden">
        <span className="font-display text-base font-semibold tracking-tight text-fg rail-compact:hidden">
          {NAV_RAIL_TEXT.wordmark}
        </span>
        <span
          aria-hidden
          className="hidden font-display text-sm font-bold text-accent rail-compact:inline"
        >
          {NAV_RAIL_TEXT.wordmarkShort}
        </span>
      </div>

      <nav aria-label={NAV_RAIL_TEXT.navLabel} className="flex-1 px-2 pt-2 max-sm:py-1.5">
        <ul className="flex flex-col gap-1 max-sm:flex-row">
          {NAV_ITEMS.map((item) => {
            const Icon = NAV_ICONS[item.icon];
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <li key={item.id} className="group/tile relative max-sm:flex-1">
                <Link
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'relative flex h-tile items-center gap-3 rounded-tile px-3 text-sm font-medium',
                    'transition-colors duration-fast rail-compact:justify-center rail-compact:px-0',
                    'max-sm:h-auto max-sm:flex-col max-sm:gap-0.5 max-sm:py-1.5 max-sm:text-xs',
                    active
                      ? 'bg-accent-soft text-fg'
                      : 'text-fg-muted hover:bg-surface-raised hover:text-fg',
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      'signal-bar absolute top-2 bottom-2 -left-2 w-1 rounded-r-full shadow-signal',
                      'origin-center transition-transform duration-slow',
                      'max-sm:inset-x-6 max-sm:-top-1.5 max-sm:bottom-auto max-sm:h-1 max-sm:w-auto max-sm:rounded-r-none max-sm:rounded-b-full',
                      active ? 'scale-100' : 'scale-y-0 max-sm:scale-y-100 max-sm:scale-x-0',
                    )}
                  />
                  <Icon
                    size={SHELL.railIconSize}
                    aria-hidden
                    className={active ? 'text-accent' : undefined}
                  />
                  <span className="font-display rail-compact:sr-only max-sm:not-sr-only!">
                    {item.label}
                  </span>
                </Link>
                {/* Label bubble for the compact rail; the link already has its text for screen readers. */}
                <span
                  aria-hidden
                  className={cn(
                    'pointer-events-none absolute top-1/2 left-full z-50 ml-2 hidden -translate-y-1/2',
                    'rounded-input border border-line bg-surface-raised px-2 py-1 text-xs whitespace-nowrap text-fg shadow-panel',
                    'opacity-0 transition-opacity duration-fast rail-compact:block max-sm:hidden!',
                    'group-focus-within/tile:opacity-100 group-focus-within/tile:delay-tooltip group-hover/tile:opacity-100 group-hover/tile:delay-tooltip',
                  )}
                >
                  {item.label}
                </span>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="flex items-center justify-between gap-2 border-t border-line p-3 rail-compact:flex-col rail-compact:px-2 max-sm:hidden">
        <ThemeSwitcher className="rail-compact:flex-col" />
        <button
          type="button"
          onClick={toggleNav}
          aria-label={toggleLabel}
          title={toggleLabel}
          className="inline-flex size-8 items-center justify-center rounded-control text-fg-muted transition-colors duration-fast hover:bg-surface-raised hover:text-fg max-md:hidden"
        >
          <ToggleIcon size={16} aria-hidden />
        </button>
      </div>
    </aside>
  );
}

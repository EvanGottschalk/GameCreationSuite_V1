import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { REGION_PROPS } from './useRegionCycling';

export interface SectionHeaderProps {
  title: string;
  /** Controls placed right after the title (e.g. the Workspace project switcher). */
  leading?: ReactNode;
  /** Right-aligned controls (section toolbar). */
  actions?: ReactNode;
  /** On phones, keep the title for screen readers only, so `leading` has room (Workspace). */
  hideTitleOnPhone?: boolean;
}

/** Top bar of a section. Same height as the rail's wordmark row so the two line up. */
export function SectionHeader({ title, leading, actions, hideTitleOnPhone }: SectionHeaderProps) {
  return (
    <header
      {...REGION_PROPS}
      className="flex h-topbar shrink-0 items-center justify-between gap-4 border-b border-line bg-surface px-5 max-sm:gap-2 max-sm:px-3"
    >
      <div className="flex min-w-0 items-center gap-2">
        <h1
          className={cn(
            'shrink-0 font-display text-base font-semibold tracking-tight text-fg',
            hideTitleOnPhone && 'max-sm:sr-only',
          )}
        >
          {title}
        </h1>
        {leading}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </header>
  );
}

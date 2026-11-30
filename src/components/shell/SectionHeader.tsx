import type { ReactNode } from 'react';

export interface SectionHeaderProps {
  title: string;
  /** Controls placed right after the title (e.g. the Workspace project switcher). */
  leading?: ReactNode;
  /** Right-aligned controls (section toolbar). */
  actions?: ReactNode;
}

/** Top bar of a section. Same height as the rail's wordmark row so the two line up. */
export function SectionHeader({ title, leading, actions }: SectionHeaderProps) {
  return (
    <header className="flex h-topbar shrink-0 items-center justify-between gap-4 border-b border-line bg-surface px-5">
      <div className="flex min-w-0 items-center gap-2">
        <h1 className="shrink-0 font-display text-base font-semibold tracking-tight text-fg">
          {title}
        </h1>
        {leading}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </header>
  );
}

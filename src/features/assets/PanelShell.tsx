import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface PanelShellProps {
  /** Panel type id, for tests and styling hooks. */
  panel: string;
  toolbar?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  /** Padding around the scrolling body. */
  padded?: boolean;
}

/** The frame every real panel uses: optional toolbar, scrolling body, optional footer. */
export function PanelShell({ panel, toolbar, footer, children, padded = true }: PanelShellProps) {
  return (
    <div className="flex h-full min-h-0 flex-col bg-surface" data-panel={panel}>
      {toolbar && (
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-line px-3 py-2">
          {toolbar}
        </div>
      )}
      <div className={cn('min-h-0 flex-1 overflow-auto', padded && 'p-3')}>{children}</div>
      {footer && (
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-line px-3 py-2">
          {footer}
        </div>
      )}
    </div>
  );
}

/** Centered message for an empty panel. */
export function PanelEmpty({
  icon,
  title,
  body,
  actions,
}: {
  icon?: ReactNode;
  title?: string;
  body: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex h-full min-h-40 items-center justify-center p-4">
      <div className="flex max-w-64 flex-col items-center gap-2 text-center">
        {icon && <div className="mb-1 text-accent">{icon}</div>}
        {title && <p className="font-display text-sm font-semibold text-fg">{title}</p>}
        <p className="text-sm text-fg-muted">{body}</p>
        {actions && <div className="mt-2 flex flex-wrap justify-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}

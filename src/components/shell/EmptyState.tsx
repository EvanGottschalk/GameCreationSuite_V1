import type { ReactNode } from 'react';

export interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  body: string;
  actions?: ReactNode;
}

/** Centered "nothing here yet" block whose job is to point at the next action. */
export function EmptyState({ icon, title, body, actions }: EmptyStateProps) {
  return (
    <div className="flex flex-1 items-center justify-center p-8">
      <div className="flex max-w-sm flex-col items-center gap-3 text-center">
        {icon && (
          <div className="mb-1 flex size-11 items-center justify-center rounded-tile border border-line bg-surface text-accent">
            {icon}
          </div>
        )}
        <h2 className="font-display text-lg font-semibold text-fg">{title}</h2>
        <p className="text-sm leading-relaxed text-fg-muted">{body}</p>
        {actions && <div className="mt-2 flex flex-wrap justify-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}

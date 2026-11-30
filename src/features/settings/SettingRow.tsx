import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface SettingRowProps {
  label: string;
  help?: string;
  /** Id for the label, so a control can use aria-labelledby. */
  labelId?: string;
  children: ReactNode;
  /** Stack the control under the label at every width (for wide controls). */
  stacked?: boolean;
}

/** One setting: label and help on the left, the control on the right (stacked on small screens). */
export function SettingRow({ label, help, labelId, children, stacked = false }: SettingRowProps) {
  return (
    <div
      className={cn(
        'flex flex-col gap-3 border-t border-line pt-4 first:border-t-0 first:pt-0',
        !stacked && 'sm:flex-row sm:items-center sm:justify-between sm:gap-8',
      )}
    >
      <div className="min-w-0">
        <p id={labelId} className="text-sm font-medium text-fg">
          {label}
        </p>
        {help && <p className="mt-0.5 max-w-prose text-sm text-fg-muted">{help}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

/** A titled group of rows inside a settings section. */
export function SettingGroup({
  title,
  help,
  actions,
  children,
}: {
  title?: string;
  help?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4">
      {(title || help || actions) && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
          <div className="min-w-0 flex-1">
            {title && <h3 className="font-display text-sm font-semibold text-fg">{title}</h3>}
            {help && <p className="mt-0.5 max-w-prose text-sm text-fg-muted">{help}</p>}
          </div>
          {actions && <div className="shrink-0">{actions}</div>}
        </div>
      )}
      <div className="flex flex-col gap-4 rounded-tile border border-line bg-surface p-4">
        {children}
      </div>
    </section>
  );
}

/** Small pill used for "Built-in", "Default", "Coming soon". `tone` picks the color role. */
export function Pill({
  children,
  tone = 'neutral',
}: {
  children: ReactNode;
  tone?: 'neutral' | 'accent' | 'signal' | 'warning';
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-input px-1.5 py-px text-xs whitespace-nowrap',
        tone === 'neutral' && 'bg-surface-sunken text-fg-muted',
        tone === 'accent' && 'bg-accent-soft text-accent',
        tone === 'signal' && 'bg-signal-soft text-signal',
        tone === 'warning' && 'bg-surface-sunken text-warning',
      )}
    >
      {children}
    </span>
  );
}

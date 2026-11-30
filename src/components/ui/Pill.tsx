import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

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

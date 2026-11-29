import { cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface TooltipProps {
  content: ReactNode;
  children: ReactElement<{ 'aria-describedby'?: string }>;
  side?: 'right' | 'top' | 'bottom';
  /** Extra classes for the bubble, e.g. to show it only in some states. */
  className?: string;
}

const SIDE_CLASSES = {
  right: 'left-full top-1/2 ml-2 -translate-y-1/2',
  top: 'bottom-full left-1/2 mb-2 -translate-x-1/2',
  bottom: 'top-full left-1/2 mt-2 -translate-x-1/2',
};

/** Shows on hover and keyboard focus after a short delay (TOOLTIP.openDelayMs). */
export function Tooltip({ content, children, side = 'top', className }: TooltipProps) {
  const id = useId();
  const trigger = isValidElement(children)
    ? cloneElement(children, { 'aria-describedby': id })
    : children;

  return (
    <span className="group/tooltip relative inline-flex">
      {trigger}
      <span
        role="tooltip"
        id={id}
        className={cn(
          'pointer-events-none absolute z-50 w-max max-w-60 rounded-input border border-line',
          'bg-surface-raised px-2 py-1 text-xs text-fg shadow-panel',
          'opacity-0 transition-opacity duration-fast',
          'group-hover/tooltip:opacity-100 group-hover/tooltip:delay-tooltip',
          'group-focus-within/tooltip:opacity-100 group-focus-within/tooltip:delay-tooltip',
          SIDE_CLASSES[side],
          className,
        )}
      >
        {content}
      </span>
    </span>
  );
}

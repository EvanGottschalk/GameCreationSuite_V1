import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Tooltip } from './Tooltip';

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Required: used as the accessible name and the tooltip text. */
  label: string;
  icon: ReactNode;
  tooltipSide?: 'right' | 'top' | 'bottom';
  active?: boolean;
}

export function IconButton({
  label,
  icon,
  tooltipSide = 'top',
  active = false,
  className,
  type = 'button',
  ...rest
}: IconButtonProps) {
  return (
    <Tooltip content={label} side={tooltipSide}>
      <button
        type={type}
        aria-label={label}
        className={cn(
          'inline-flex size-8 items-center justify-center rounded-control',
          'transition-colors duration-fast disabled:pointer-events-none disabled:opacity-45',
          active
            ? 'bg-accent-soft text-accent'
            : 'text-fg-muted hover:bg-surface-raised hover:text-fg',
          className,
        )}
        {...rest}
      >
        {icon}
      </button>
    </Tooltip>
  );
}

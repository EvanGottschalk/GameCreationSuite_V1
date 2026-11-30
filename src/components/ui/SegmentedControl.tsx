'use client';

import { useRef, type KeyboardEvent } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: LucideIcon;
}

export interface SegmentedControlProps<T extends string> {
  label: string;
  options: SegmentOption<T>[];
  /** Undefined: nothing shows as checked (e.g. before saved state has loaded). */
  value: T | undefined;
  onChange: (value: T) => void;
  /** Icons only; the label becomes the accessible name and tooltip. */
  iconOnly?: boolean;
  /** `sm` for panel toolbars. */
  size?: 'sm' | 'md';
  className?: string;
}

/** A row of mutually exclusive options (WAI-ARIA radio group with arrow-key navigation). */
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  iconOnly = false,
  size = 'md',
  className,
}: SegmentedControlProps<T>) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKeyDown(e: KeyboardEvent) {
    const i = Math.max(
      0,
      options.findIndex((o) => o.value === value),
    );
    let next: number | undefined;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (i + 1) % options.length;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp')
      next = (i - 1 + options.length) % options.length;
    if (next === undefined) return;
    e.preventDefault();
    onChange(options[next].value);
    refs.current[next]?.focus();
  }

  return (
    <div
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={cn(
        'inline-flex gap-0.5 rounded-control border border-line bg-surface-sunken p-0.5',
        className,
      )}
    >
      {options.map((option, index) => {
        const Icon = option.icon;
        const checked = option.value === value;
        // Roving tab stop: the checked option, or the first one when nothing is checked.
        const tabbable = checked || (value === undefined && index === 0);
        return (
          <button
            key={option.value}
            ref={(el) => {
              refs.current[index] = el;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={iconOnly ? option.label : undefined}
            title={iconOnly ? option.label : undefined}
            tabIndex={tabbable ? 0 : -1}
            onClick={() => onChange(option.value)}
            className={cn(
              'inline-flex items-center justify-center gap-2 rounded-input transition-colors duration-fast',
              iconOnly ? 'size-7' : size === 'sm' ? 'h-7 px-2 text-xs' : 'h-8 px-3 text-sm',
              checked ? 'bg-surface-raised text-fg shadow-panel' : 'text-fg-muted hover:text-fg',
            )}
          >
            {Icon && <Icon size={15} aria-hidden />}
            {!iconOnly && option.label}
          </button>
        );
      })}
    </div>
  );
}

import type { SelectHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';
import type { SelectOption } from './Field';

export interface InlineSelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  /** Accessible name (there's no visible label; the selected option says what it is). */
  label: string;
  options: SelectOption[];
}

/** A small native select for toolbars and filter rows. */
export function InlineSelect({ label, options, className, ...rest }: InlineSelectProps) {
  return (
    <select
      aria-label={label}
      className={cn(
        'h-8 max-w-full cursor-pointer rounded-input border border-line bg-surface-raised px-2 text-xs text-fg',
        'transition-colors duration-fast hover:border-line-strong focus-visible:border-accent focus-visible:outline-none',
        className,
      )}
      {...rest}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value} disabled={o.disabled}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

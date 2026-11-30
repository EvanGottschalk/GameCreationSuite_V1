import { Check } from 'lucide-react';
import { useId, type InputHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string;
  /** Keep the label for screen readers only (e.g. a checkbox on a thumbnail). */
  hideLabel?: boolean;
}

/**
 * Native checkbox (keeps keyboard + form behavior) with a custom box. Checked = violet, because
 * checking items is selection. This is the control the Reference Board uses to pick generation inputs.
 */
export function Checkbox({ label, hideLabel = false, className, ...rest }: CheckboxProps) {
  const id = useId();
  return (
    <label
      htmlFor={id}
      className={cn('group/cb inline-flex cursor-pointer items-center gap-2.5 text-sm', className)}
    >
      <span className="relative inline-flex size-4.5 shrink-0">
        <input
          id={id}
          type="checkbox"
          className={cn(
            'peer size-full cursor-pointer appearance-none rounded-input border border-line-strong',
            'bg-surface-raised transition-colors duration-fast',
            'checked:border-accent checked:bg-accent group-hover/cb:border-accent',
            'disabled:cursor-not-allowed disabled:opacity-50',
          )}
          {...rest}
        />
        <Check
          aria-hidden
          strokeWidth={3}
          className="pointer-events-none absolute inset-0.5 size-3.5 text-accent-contrast opacity-0 peer-checked:opacity-100"
        />
      </span>
      <span className={hideLabel ? 'sr-only' : 'text-fg'}>{label}</span>
    </label>
  );
}

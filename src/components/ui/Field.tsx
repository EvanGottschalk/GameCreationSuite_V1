import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { cn } from '@/lib/cn';

const CONTROL_CLASSES = cn(
  'w-full rounded-input border bg-surface-raised px-3 text-sm text-fg',
  'placeholder:text-fg-faint transition-colors duration-fast',
  'hover:border-line-strong focus-visible:border-accent focus-visible:outline-none',
  'disabled:opacity-50',
);

interface FieldShellProps {
  label: string;
  help?: string;
  error?: string;
  children: (ids: { controlId: string; describedBy?: string; invalid: boolean }) => ReactNode;
}

/** Label + control + help/error text, wired up for screen readers. */
function FieldShell({ label, help, error, children }: FieldShellProps) {
  const controlId = useId();
  const messageId = useId();
  const message = error ?? help;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={controlId} className="text-sm font-medium text-fg">
        {label}
      </label>
      {children({ controlId, describedBy: message ? messageId : undefined, invalid: !!error })}
      {message && (
        <p id={messageId} className={cn('text-xs', error ? 'text-danger' : 'text-fg-muted')}>
          {message}
        </p>
      )}
    </div>
  );
}

type Common = { label: string; help?: string; error?: string };

export function TextField({
  label,
  help,
  error,
  className,
  ...rest
}: Common & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <FieldShell label={label} help={help} error={error}>
      {({ controlId, describedBy, invalid }) => (
        <input
          id={controlId}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          className={cn(
            CONTROL_CLASSES,
            'h-9',
            invalid ? 'border-danger' : 'border-line',
            className,
          )}
          {...rest}
        />
      )}
    </FieldShell>
  );
}

export function TextAreaField({
  label,
  help,
  error,
  className,
  rows = 4,
  ...rest
}: Common & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <FieldShell label={label} help={help} error={error}>
      {({ controlId, describedBy, invalid }) => (
        <textarea
          id={controlId}
          rows={rows}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          className={cn(
            CONTROL_CLASSES,
            'resize-y py-2 leading-relaxed',
            invalid ? 'border-danger' : 'border-line',
            className,
          )}
          {...rest}
        />
      )}
    </FieldShell>
  );
}

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export function SelectField({
  label,
  help,
  error,
  options,
  className,
  ...rest
}: Common & SelectHTMLAttributes<HTMLSelectElement> & { options: SelectOption[] }) {
  return (
    <FieldShell label={label} help={help} error={error}>
      {({ controlId, describedBy, invalid }) => (
        <select
          id={controlId}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          className={cn(
            CONTROL_CLASSES,
            'h-9 cursor-pointer',
            invalid ? 'border-danger' : 'border-line',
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
      )}
    </FieldShell>
  );
}

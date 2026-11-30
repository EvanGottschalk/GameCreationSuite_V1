'use client';

import { useId } from 'react';
import { cn } from '@/lib/cn';

export interface ChoiceOption<T extends string> {
  value: T;
  label: string;
  description?: string;
  disabled?: boolean;
  /** Small tag after the label, e.g. "Coming soon". */
  badge?: string;
}

export interface ChoiceCardsProps<T extends string> {
  /** Group label (rendered as the fieldset legend). */
  label: string;
  options: ChoiceOption<T>[];
  /** Null = nothing chosen yet. */
  value: T | null;
  onChange: (value: T) => void;
  help?: string;
  error?: string;
  columns?: 1 | 2;
}

/**
 * A radio group drawn as cards, for choices that need a one-line explanation each.
 * Native radio inputs keep arrow-key navigation and form semantics. Chosen = violet (selection).
 */
export function ChoiceCards<T extends string>({
  label,
  options,
  value,
  onChange,
  help,
  error,
  columns = 2,
}: ChoiceCardsProps<T>) {
  const name = useId();
  const messageId = useId();
  const message = error ?? help;

  return (
    <fieldset
      className="flex flex-col gap-1.5"
      aria-describedby={message ? messageId : undefined}
      aria-invalid={error ? true : undefined}
    >
      <legend className="mb-1.5 text-sm font-medium text-fg">{label}</legend>
      <div className={cn('grid gap-2', columns === 2 && 'sm:grid-cols-2')}>
        {options.map((option) => {
          const checked = option.value === value;
          return (
            <label
              key={option.value}
              className={cn(
                'relative flex cursor-pointer flex-col gap-1 rounded-tile border p-3',
                'transition-colors duration-fast has-[:focus-visible]:outline-2',
                'has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus',
                checked
                  ? 'border-accent bg-accent-soft'
                  : error
                    ? 'border-danger bg-surface-raised'
                    : 'border-line bg-surface-raised hover:border-line-strong',
                option.disabled && 'cursor-not-allowed opacity-55 hover:border-line',
              )}
            >
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={checked}
                disabled={option.disabled}
                onChange={() => onChange(option.value)}
                className="sr-only"
              />
              <span className="flex items-center gap-2">
                <span
                  aria-hidden
                  className={cn(
                    'flex size-4 shrink-0 items-center justify-center rounded-full border',
                    checked ? 'border-accent' : 'border-line-strong',
                  )}
                >
                  {checked && <span className="size-2 rounded-full bg-accent" />}
                </span>
                <span className="text-sm font-medium text-fg">{option.label}</span>
                {option.badge && (
                  <span className="rounded-input bg-accent-soft px-1.5 py-px text-xs text-accent">
                    {option.badge}
                  </span>
                )}
              </span>
              {option.description && (
                <span className="pl-6 text-xs leading-relaxed text-fg-muted">
                  {option.description}
                </span>
              )}
            </label>
          );
        })}
      </div>
      {message && (
        <p id={messageId} className={cn('text-xs', error ? 'text-danger' : 'text-fg-muted')}>
          {message}
        </p>
      )}
    </fieldset>
  );
}

'use client';

import { Check, ChevronDown } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { cn } from '@/lib/cn';

export type MenuEntry =
  | {
      kind: 'item';
      id: string;
      label: string;
      description?: string;
      icon?: ReactNode;
      /** Short tag shown at the right edge, e.g. "Default". */
      badge?: string;
      disabled?: boolean;
      /** 'checkbox' toggles (stays open); 'radio' marks the current choice. */
      role?: 'checkbox' | 'radio';
      checked?: boolean;
      onSelect: () => void;
    }
  | { kind: 'separator'; id: string }
  | { kind: 'heading'; id: string; label: string };

export interface MenuProps {
  /** Visible trigger content; its text is also the trigger's accessible name. */
  trigger: ReactNode;
  /** Accessible name for the open menu. */
  label: string;
  entries: MenuEntry[];
  align?: 'start' | 'end';
  /**
   * Icon-only trigger (e.g. a "⋯" button). `trigger` is then the icon and `label` becomes the
   * trigger's accessible name; no chevron is shown.
   */
  iconTrigger?: boolean;
}

const ROLE: Record<'checkbox' | 'radio' | 'plain', string> = {
  checkbox: 'menuitemcheckbox',
  radio: 'menuitemradio',
  plain: 'menuitem',
};

/** Dropdown menu (WAI-ARIA menu button pattern): arrow keys, Home/End, Escape, click-away. */
export function Menu({ trigger, label, entries, align = 'start', iconTrigger = false }: MenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  const items = () =>
    Array.from(
      listRef.current?.querySelectorAll<HTMLButtonElement>('[data-menu-item]:not(:disabled)') ?? [],
    );

  const close = useCallback((returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  }, []);

  // Focus the checked item (or the first one) when the menu opens.
  useEffect(() => {
    if (!open) return;
    const all = items();
    (all.find((el) => el.getAttribute('aria-checked') === 'true') ?? all[0])?.focus();
  }, [open]);

  // Close on any pointer press outside the menu.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) close(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open, close]);

  const onListKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const all = items();
    const index = all.indexOf(document.activeElement as HTMLButtonElement);
    const focusAt = (i: number) => all[(i + all.length) % all.length]?.focus();
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        focusAt(index + 1);
        break;
      case 'ArrowUp':
        e.preventDefault();
        focusAt(index - 1);
        break;
      case 'Home':
        e.preventDefault();
        focusAt(0);
        break;
      case 'End':
        e.preventDefault();
        focusAt(all.length - 1);
        break;
      case 'Escape':
        e.preventDefault();
        close(true);
        break;
      case 'Tab':
        close(false);
        break;
    }
  };

  const onTriggerKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
    }
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={iconTrigger ? label : undefined}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={onTriggerKeyDown}
        className={cn(
          'inline-flex h-8 items-center gap-1.5 rounded-control text-sm font-medium',
          'transition-colors duration-fast',
          iconTrigger ? 'w-8 justify-center' : 'px-2.5',
          open
            ? 'bg-surface-raised text-fg'
            : 'text-fg-muted hover:bg-surface-raised hover:text-fg',
        )}
      >
        {trigger}
        {!iconTrigger && (
          <ChevronDown
            size={14}
            aria-hidden
            className={cn('transition-transform duration-fast', open && 'rotate-180')}
          />
        )}
      </button>

      {open && (
        <div
          ref={listRef}
          id={menuId}
          role="menu"
          aria-label={label}
          onKeyDown={onListKeyDown}
          className={cn(
            'absolute top-full z-50 mt-1.5 flex w-72 flex-col rounded-panel border border-line',
            'bg-surface p-1.5 shadow-panel',
            align === 'end' ? 'right-0' : 'left-0',
          )}
        >
          {entries.map((entry) => {
            if (entry.kind === 'separator') {
              return <div key={entry.id} role="separator" className="my-1.5 h-px bg-line" />;
            }
            if (entry.kind === 'heading') {
              return (
                <div
                  key={entry.id}
                  role="presentation"
                  className="px-2.5 pt-2 pb-1 text-xs font-medium text-fg-faint"
                >
                  {entry.label}
                </div>
              );
            }
            const checkable = entry.role !== undefined;
            return (
              <button
                key={entry.id}
                type="button"
                data-menu-item
                role={ROLE[entry.role ?? 'plain']}
                aria-checked={checkable ? !!entry.checked : undefined}
                disabled={entry.disabled}
                onClick={() => {
                  entry.onSelect();
                  if (entry.role !== 'checkbox') close(true);
                }}
                className={cn(
                  'flex w-full items-start gap-2.5 rounded-control px-2.5 py-1.5 text-left text-sm',
                  'text-fg transition-colors duration-fast',
                  'hover:bg-surface-raised focus-visible:bg-surface-raised focus-visible:-outline-offset-2',
                  'disabled:pointer-events-none disabled:text-fg-faint',
                )}
              >
                {checkable && (
                  <span className="flex h-5 w-4 shrink-0 items-center text-accent">
                    {entry.checked && <Check size={14} aria-hidden />}
                  </span>
                )}
                {entry.icon && (
                  <span className="flex h-5 shrink-0 items-center text-fg-muted">{entry.icon}</span>
                )}
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate leading-5">{entry.label}</span>
                  {entry.description && (
                    <span className="text-xs leading-snug text-fg-muted">{entry.description}</span>
                  )}
                </span>
                {entry.badge && (
                  <span className="mt-0.5 shrink-0 rounded-input bg-accent-soft px-1.5 py-0.5 text-xs leading-none font-medium text-accent">
                    {entry.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

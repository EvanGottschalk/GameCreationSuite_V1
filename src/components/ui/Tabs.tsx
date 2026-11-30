'use client';

import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface TabItem {
  id: string;
  label: string;
  disabled?: boolean;
  /** Small note after the label, e.g. "Coming soon". */
  note?: string;
}

export interface TabsProps {
  label: string;
  items: TabItem[];
  value: string;
  onChange: (id: string) => void;
  children: (activeId: string) => ReactNode;
}

/** WAI-ARIA tabs with arrow-key navigation that skips disabled tabs. */
export function Tabs({ label, items, value, onChange, children }: TabsProps) {
  const baseId = useId();
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const enabled = items.filter((t) => !t.disabled);

  // Keep the selected tab visible when the tab list scrolls (narrow screens, deep links).
  useEffect(() => {
    refs.current[value]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [value]);

  function onKeyDown(e: KeyboardEvent) {
    const i = enabled.findIndex((t) => t.id === value);
    let next: TabItem | undefined;
    if (e.key === 'ArrowRight') next = enabled[(i + 1) % enabled.length];
    if (e.key === 'ArrowLeft') next = enabled[(i - 1 + enabled.length) % enabled.length];
    if (e.key === 'Home') next = enabled[0];
    if (e.key === 'End') next = enabled[enabled.length - 1];
    if (next) {
      e.preventDefault();
      onChange(next.id);
      refs.current[next.id]?.focus();
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div
        role="tablist"
        aria-label={label}
        onKeyDown={onKeyDown}
        // Scrolls sideways when the tabs don't fit (narrow screens).
        className="inline-flex w-fit max-w-full gap-1 overflow-x-auto rounded-control border border-line bg-surface-sunken p-1"
      >
        {items.map((tab) => {
          const selected = tab.id === value;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                refs.current[tab.id] = el;
              }}
              role="tab"
              type="button"
              id={`${baseId}-tab-${tab.id}`}
              aria-selected={selected}
              aria-controls={`${baseId}-panel-${tab.id}`}
              aria-disabled={tab.disabled || undefined}
              tabIndex={selected ? 0 : -1}
              disabled={tab.disabled}
              onClick={() => onChange(tab.id)}
              className={cn(
                'inline-flex h-7 shrink-0 items-center gap-2 rounded-input px-3 text-sm whitespace-nowrap transition-colors duration-fast',
                selected ? 'bg-surface-raised text-fg shadow-panel' : 'text-fg-muted hover:text-fg',
                'disabled:cursor-not-allowed disabled:text-fg-faint disabled:hover:text-fg-faint',
              )}
            >
              {tab.label}
              {tab.note && (
                <span className="rounded-input bg-accent-soft px-1.5 py-px text-xs text-accent">
                  {tab.note}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div
        role="tabpanel"
        id={`${baseId}-panel-${value}`}
        aria-labelledby={`${baseId}-tab-${value}`}
      >
        {children(value)}
      </div>
    </div>
  );
}

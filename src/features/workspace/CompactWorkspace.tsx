'use client';

import { useEffect, useId, useRef, type KeyboardEvent } from 'react';
import { COMPACT_PANEL_ORDER, PANELS, WORKSPACE_TEXT, type PanelId } from '@config/panel_config';
import { REGION_PROPS } from '@/components/shell/useRegionCycling';
import { cn } from '@/lib/cn';
import { useUiStore } from '@/stores/uiStore';
import { PANEL_ICONS } from './panelIcons';
import { STANDALONE_PANELS } from './panelRegistry';

/**
 * The Workspace on small screens: one panel at a time, picked from a tab strip. Docking needs
 * room, so below COMPACT_WORKSPACE_QUERY this replaces the dock. The saved dock layout is left
 * untouched, so widening the window brings it back as it was.
 */
export function CompactWorkspace() {
  const baseId = useId();
  const active = useUiStore((s) => s.compactPanel);
  const setActive = useUiStore((s) => s.setCompactPanel);
  const refs = useRef<Partial<Record<PanelId, HTMLButtonElement | null>>>({});
  const Panel = STANDALONE_PANELS[active];

  // Keep the selected tab in view when the strip scrolls sideways.
  useEffect(() => {
    refs.current[active]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [active]);

  function onKeyDown(e: KeyboardEvent) {
    const i = COMPACT_PANEL_ORDER.indexOf(active);
    const last = COMPACT_PANEL_ORDER.length - 1;
    const next =
      e.key === 'ArrowRight'
        ? COMPACT_PANEL_ORDER[i === last ? 0 : i + 1]
        : e.key === 'ArrowLeft'
          ? COMPACT_PANEL_ORDER[i === 0 ? last : i - 1]
          : e.key === 'Home'
            ? COMPACT_PANEL_ORDER[0]
            : e.key === 'End'
              ? COMPACT_PANEL_ORDER[last]
              : undefined;
    if (!next) return;
    e.preventDefault();
    setActive(next);
    refs.current[next]?.focus();
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-bg" data-workspace="compact">
      <div
        {...REGION_PROPS}
        role="tablist"
        aria-label={WORKSPACE_TEXT.compactTabsLabel}
        onKeyDown={onKeyDown}
        className="flex shrink-0 gap-1 overflow-x-auto border-b border-line bg-surface px-2 py-1.5"
      >
        {COMPACT_PANEL_ORDER.map((id) => {
          const Icon = PANEL_ICONS[PANELS[id].icon];
          const selected = id === active;
          return (
            <button
              key={id}
              ref={(el) => {
                refs.current[id] = el;
              }}
              type="button"
              role="tab"
              id={`${baseId}-tab-${id}`}
              aria-selected={selected}
              aria-controls={`${baseId}-panel`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(id)}
              className={cn(
                'inline-flex h-8 shrink-0 items-center gap-2 rounded-control px-3 text-sm whitespace-nowrap',
                'transition-colors duration-fast',
                selected
                  ? 'bg-accent-soft text-fg'
                  : 'text-fg-muted hover:bg-surface-raised hover:text-fg',
              )}
            >
              <Icon size={15} aria-hidden className={selected ? 'text-accent' : undefined} />
              {PANELS[id].title}
            </button>
          );
        })}
      </div>
      <div
        {...REGION_PROPS}
        role="tabpanel"
        id={`${baseId}-panel`}
        aria-labelledby={`${baseId}-tab-${active}`}
        className="flex min-h-0 flex-1 flex-col p-1.5"
      >
        <div className="min-h-0 flex-1 overflow-hidden rounded-panel border border-line bg-surface">
          <Panel key={active} />
        </div>
      </div>
    </div>
  );
}

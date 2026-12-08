'use client';

import { useEffect } from 'react';
import { DOCK_DOM } from '@config/panel_config';
import { KEYBOARD } from '@config/ui_config';

/** Spread onto an element to make it an F6 region. */
export const REGION_PROPS = { [KEYBOARD.regionAttribute]: '' };

const isShown = (el: Element) => el.getClientRects().length > 0;

interface Region {
  element: HTMLElement;
  /** Where focus lands when the region is entered. */
  entry: HTMLElement;
}

/**
 * The page's regions (marked elements and the Workspace's panel groups), in the order their entry
 * points appear. A region that holds other regions (the page content around a section header or
 * the dock) only counts for its own controls, and is skipped when it has none.
 */
function findRegions(): Region[] {
  const selector = `[${KEYBOARD.regionAttribute}], ${DOCK_DOM.group}`;
  const elements = Array.from(document.querySelectorAll<HTMLElement>(selector)).filter(isShown);
  const regions: Region[] = [];
  for (const element of elements) {
    const nested = elements.filter((other) => other !== element && element.contains(other));
    const own = (el: HTMLElement) => isShown(el) && !nested.some((n) => n.contains(el));
    const entry = element.matches(DOCK_DOM.group)
      ? element.querySelector<HTMLElement>(DOCK_DOM.focusableTab)
      : KEYBOARD.regionEntrySelectors
          .map((s) => Array.from(element.querySelectorAll<HTMLElement>(s)).find(own))
          .find(Boolean);
    if (entry) regions.push({ element, entry });
  }
  return regions.sort((a, b) =>
    a.entry.compareDocumentPosition(b.entry) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
  );
}

/** The innermost region holding the focused element, by index. */
function currentIndex(regions: Region[]): number {
  let best = -1;
  regions.forEach((r, i) => {
    if (!r.element.contains(document.activeElement)) return;
    if (best === -1 || regions[best].element.contains(r.element)) best = i;
  });
  return best;
}

/**
 * F6 moves focus to the next region (nav rail, section header, each Workspace panel group or
 * the page content); Shift+F6 to the previous one. Wraps around. Mounted once by AppChrome.
 */
export function useRegionCycling() {
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== KEYBOARD.regionCycleKey || e.altKey || e.ctrlKey || e.metaKey) return;
      // Dialogs keep focus inside themselves.
      if (document.querySelector('dialog[open]')) return;
      const regions = findRegions();
      if (regions.length === 0) return;
      e.preventDefault();
      const current = currentIndex(regions);
      const step = e.shiftKey ? -1 : 1;
      const next =
        current === -1
          ? e.shiftKey
            ? regions.length - 1
            : 0
          : (current + step + regions.length) % regions.length;
      regions[next].entry.focus();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);
}

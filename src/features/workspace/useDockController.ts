'use client';

import type { DockviewApi, DockviewReadyEvent } from 'dockview-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FACTORY_DEFAULT_PRESET_ID,
  LAYOUT_AUTOSAVE_DELAY_MS,
  NEW_PANEL_WIDTH_RATIO,
  PANEL_IDS,
  PRESET_TOAST_TEXT,
  type PanelId,
} from '@config/panel_config';
import { toast } from '@/stores/toastStore';
import { useLayoutStore } from './layoutStore';
import { applyBuiltInPreset, findBuiltInPreset, panelOptions } from './presets';

export interface DockController {
  onReady: (event: DockviewReadyEvent) => void;
  /** Panel ids currently in the dock (docked or floating). */
  openPanels: ReadonlySet<PanelId>;
  loadPreset: (presetId: string) => void;
  /** Reloads the active preset, discarding changes since it was loaded. */
  resetLayout: () => void;
  togglePanel: (id: PanelId) => void;
  /** Serialized current layout, for saving presets. Null before the dock is ready. */
  snapshot: () => ReturnType<DockviewApi['toJSON']> | null;
}

const isPanelId = (id: string): id is PanelId => (PANEL_IDS as readonly string[]).includes(id);

const notifyRestoreFailed = () =>
  toast({ title: PRESET_TOAST_TEXT.restoreFailed, body: PRESET_TOAST_TEXT.restoreFailedBody });

/** Runs `fn` after the dock has finished its own layout passes (two animation frames). */
function afterLayoutSettles(fn: () => void) {
  requestAnimationFrame(() => requestAnimationFrame(fn));
}

/**
 * Owns the dockview instance: restores the saved layout, applies presets, auto-saves changes,
 * and opens/closes panels for the Window menu.
 */
export function useDockController(): DockController {
  const apiRef = useRef<DockviewApi | null>(null);
  // True while a preset or saved layout is being loaded, so those changes aren't auto-saved.
  const applyingRef = useRef(false);
  const saveTimerRef = useRef<number | null>(null);
  const [openPanels, setOpenPanels] = useState<ReadonlySet<PanelId>>(new Set());

  const syncOpenPanels = useCallback(() => {
    const api = apiRef.current;
    if (!api) return;
    setOpenPanels(new Set(api.panels.map((p) => p.id).filter(isPanelId)));
  }, []);

  const saveNow = useCallback(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const api = apiRef.current;
    if (!api || applyingRef.current) return;
    try {
      useLayoutStore.getState().saveCurrentLayout(api.toJSON());
    } catch {
      // The dock was already disposed (e.g. while leaving the page); nothing to save.
    }
  }, []);

  const scheduleSave = useCallback(() => {
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(saveNow, LAYOUT_AUTOSAVE_DELAY_MS);
  }, [saveNow]);

  /** Builds a preset in the dock. Returns false if a user preset's saved layout was unusable. */
  const buildPreset = useCallback((api: DockviewApi, presetId: string): boolean => {
    const builtIn = findBuiltInPreset(presetId);
    if (builtIn) {
      applyBuiltInPreset(api, builtIn);
      return true;
    }
    const user = useLayoutStore.getState().userPresets.find((p) => p.id === presetId);
    try {
      if (!user) throw new Error(`Unknown preset ${presetId}`);
      api.fromJSON(user.layout);
      return true;
    } catch {
      applyBuiltInPreset(api, findBuiltInPreset(FACTORY_DEFAULT_PRESET_ID)!);
      return false;
    }
  }, []);

  const loadPreset = useCallback(
    (presetId: string) => {
      const api = apiRef.current;
      if (!api) return;
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
      applyingRef.current = true;
      const ok = buildPreset(api, presetId);
      if (!ok) notifyRestoreFailed();
      afterLayoutSettles(() => {
        useLayoutStore
          .getState()
          .markPresetApplied(ok ? presetId : FACTORY_DEFAULT_PRESET_ID, api.toJSON());
        applyingRef.current = false;
        syncOpenPanels();
      });
    },
    [buildPreset, syncOpenPanels],
  );

  const resetLayout = useCallback(() => {
    loadPreset(useLayoutStore.getState().activePresetId);
  }, [loadPreset]);

  const onReady = useCallback(
    ({ api }: DockviewReadyEvent) => {
      apiRef.current = api;
      api.onDidLayoutChange(() => {
        syncOpenPanels();
        if (!applyingRef.current) scheduleSave();
      });

      const { currentLayout, defaultPresetId } = useLayoutStore.getState();
      if (!currentLayout) {
        loadPreset(defaultPresetId);
        return;
      }
      // Restore the auto-saved layout without changing which preset it belongs to.
      applyingRef.current = true;
      try {
        api.fromJSON(currentLayout);
        afterLayoutSettles(() => {
          applyingRef.current = false;
          syncOpenPanels();
        });
      } catch {
        applyingRef.current = false;
        notifyRestoreFailed();
        loadPreset(defaultPresetId);
      }
    },
    [loadPreset, scheduleSave, syncOpenPanels],
  );

  const togglePanel = useCallback((id: PanelId) => {
    const api = apiRef.current;
    if (!api) return;
    const existing = api.getPanel(id);
    if (existing) {
      existing.api.close();
      return;
    }
    // New panels open as a column on the right edge of the dock.
    api.addPanel({
      ...panelOptions(id),
      position: { direction: 'right' },
      initialWidth: Math.round(api.width * NEW_PANEL_WIDTH_RATIO),
    });
  }, []);

  const snapshot = useCallback(() => apiRef.current?.toJSON() ?? null, []);

  // Never lose the last change: save immediately when the page is hidden or the dock unmounts.
  useEffect(() => {
    const flush = () => {
      if (saveTimerRef.current !== null) saveNow();
    };
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      flush();
      apiRef.current = null;
    };
  }, [saveNow]);

  return useMemo(
    () => ({ onReady, openPanels, loadPreset, resetLayout, togglePanel, snapshot }),
    [onReady, openPanels, loadPreset, resetLayout, togglePanel, snapshot],
  );
}

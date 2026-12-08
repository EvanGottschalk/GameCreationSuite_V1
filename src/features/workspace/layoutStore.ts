import type { SerializedDockview } from 'dockview-react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { serverJsonStorage } from '@/lib/data/serverStorage';
import {
  BUILT_IN_PRESETS,
  FACTORY_DEFAULT_PRESET_ID,
  PRESET_DIALOG_TEXT,
  USER_PRESET_ID_PREFIX,
  WORKSPACE_STORAGE_KEY,
  WORKSPACE_STORAGE_VERSION,
} from '@config/panel_config';
import { layoutSignature } from './layoutSignature';
import { findBuiltInPreset } from './presets';

export interface UserPreset {
  id: string;
  name: string;
  layout: SerializedDockview;
}

interface LayoutState {
  /** The live layout, auto-saved after every change. Null until the first save. */
  currentLayout: SerializedDockview | null;
  /** Preset the current layout came from (built-in or user id). */
  activePresetId: string;
  /** layoutSignature() of the active preset as it was loaded. */
  presetSignature: string;
  /** True when the current layout no longer matches the active preset. */
  modified: boolean;
  /** Preset loaded on first visit and by "Reset layout" from an empty dock. */
  defaultPresetId: string;
  userPresets: UserPreset[];
  /** True once persisted state has loaded. Not persisted. */
  hydrated: boolean;

  saveCurrentLayout: (layout: SerializedDockview) => void;
  /** Records that a preset was just applied to the dock. */
  markPresetApplied: (presetId: string, layout: SerializedDockview) => void;
  /** Saves `layout` as a new user preset and makes it active. Returns its id. */
  addUserPreset: (name: string, layout: SerializedDockview) => string;
  updateUserPreset: (id: string, layout: SerializedDockview) => void;
  renameUserPreset: (id: string, name: string) => void;
  deleteUserPreset: (id: string) => void;
  /** Puts a deleted preset back (Undo): same place in the list, default and active if it was. */
  restoreUserPreset: (
    preset: UserPreset,
    index: number,
    was: { default: boolean; active: boolean },
  ) => void;
  setDefaultPreset: (id: string) => void;
  /** Deletes every user preset and the saved layout; the next Workspace visit loads the factory preset. */
  resetAll: () => void;
}

/** True if `id` names a built-in preset or one of `userPresets`. */
export function presetExists(id: string, userPresets: UserPreset[]): boolean {
  return !!findBuiltInPreset(id) || userPresets.some((p) => p.id === id);
}

/**
 * Returns an error message for a proposed preset name, or undefined when it is usable.
 * Names are unique (ignoring case) across built-in and user presets.
 */
export function presetNameError(
  name: string,
  userPresets: UserPreset[],
  ignoreId?: string,
): string | undefined {
  const wanted = name.trim().toLowerCase();
  if (!wanted) return PRESET_DIALOG_TEXT.nameRequired;
  const taken =
    BUILT_IN_PRESETS.some((p) => p.name.toLowerCase() === wanted) ||
    userPresets.some((p) => p.id !== ignoreId && p.name.toLowerCase() === wanted);
  return taken ? PRESET_DIALOG_TEXT.nameTaken : undefined;
}

// A fresh install: no saved layout, so the Workspace applies the factory default preset.
const FACTORY_STATE = {
  currentLayout: null,
  activePresetId: FACTORY_DEFAULT_PRESET_ID,
  presetSignature: '',
  modified: false,
  defaultPresetId: FACTORY_DEFAULT_PRESET_ID,
} satisfies Partial<LayoutState>;

function newUserPresetId(): string {
  return `${USER_PRESET_ID_PREFIX}${crypto.randomUUID()}`;
}

/**
 * Workspace layout state, persisted to localStorage (moves to the database in Phase 9).
 * `skipHydration` keeps the server render and first client render identical; the Workspace
 * rehydrates on mount and waits for `hydrated` before building the dock.
 */
export const useLayoutStore = create<LayoutState>()(
  persist(
    (set) => ({
      ...FACTORY_STATE,
      userPresets: [],
      hydrated: false,

      saveCurrentLayout: (layout) =>
        set((s) => ({
          currentLayout: layout,
          modified: layoutSignature(layout) !== s.presetSignature,
        })),

      markPresetApplied: (presetId, layout) =>
        set({
          activePresetId: presetId,
          currentLayout: layout,
          presetSignature: layoutSignature(layout),
          modified: false,
        }),

      addUserPreset: (name, layout) => {
        const id = newUserPresetId();
        set((s) => ({
          userPresets: [...s.userPresets, { id, name, layout }],
          activePresetId: id,
          presetSignature: layoutSignature(layout),
          modified: false,
        }));
        return id;
      },

      updateUserPreset: (id, layout) =>
        set((s) => {
          const userPresets = s.userPresets.map((p) => (p.id === id ? { ...p, layout } : p));
          if (s.activePresetId !== id) return { userPresets };
          return { userPresets, presetSignature: layoutSignature(layout), modified: false };
        }),

      renameUserPreset: (id, name) =>
        set((s) => ({
          userPresets: s.userPresets.map((p) => (p.id === id ? { ...p, name } : p)),
        })),

      deleteUserPreset: (id) =>
        set((s) => {
          const defaultPresetId =
            s.defaultPresetId === id ? FACTORY_DEFAULT_PRESET_ID : s.defaultPresetId;
          const wasActive = s.activePresetId === id;
          return {
            userPresets: s.userPresets.filter((p) => p.id !== id),
            defaultPresetId,
            // Deleting a preset never changes the dock; the layout just stops being tied to it.
            activePresetId: wasActive ? defaultPresetId : s.activePresetId,
            modified: wasActive ? true : s.modified,
          };
        }),

      restoreUserPreset: (preset, index, was) =>
        set((s) => {
          if (s.userPresets.some((p) => p.id === preset.id)) return {};
          const userPresets = [...s.userPresets];
          userPresets.splice(Math.min(index, userPresets.length), 0, preset);
          const patch: Partial<LayoutState> = { userPresets };
          if (was.default) patch.defaultPresetId = preset.id;
          if (was.active) {
            const signature = layoutSignature(preset.layout);
            patch.activePresetId = preset.id;
            patch.presetSignature = signature;
            patch.modified = s.currentLayout
              ? layoutSignature(s.currentLayout) !== signature
              : false;
          }
          return patch;
        }),

      setDefaultPreset: (id) => set({ defaultPresetId: id }),

      resetAll: () => set({ ...FACTORY_STATE, userPresets: [] }),
    }),
    {
      name: WORKSPACE_STORAGE_KEY,
      version: WORKSPACE_STORAGE_VERSION,
      storage: serverJsonStorage(),
      partialize: ({
        currentLayout,
        activePresetId,
        presetSignature,
        modified,
        defaultPresetId,
        userPresets,
      }) => ({
        currentLayout,
        activePresetId,
        presetSignature,
        modified,
        defaultPresetId,
        userPresets,
      }),
      // Stored data from an older version is dropped rather than migrated (pre-release).
      migrate: () => ({}),
      skipHydration: true,
      onRehydrateStorage: () => () => {
        const s = useLayoutStore.getState();
        // Repair ids that point at presets which no longer exist.
        const patch: Partial<LayoutState> = { hydrated: true };
        if (!presetExists(s.defaultPresetId, s.userPresets)) {
          patch.defaultPresetId = FACTORY_DEFAULT_PRESET_ID;
        }
        if (!presetExists(s.activePresetId, s.userPresets)) {
          patch.activePresetId = patch.defaultPresetId ?? s.defaultPresetId;
          patch.modified = true;
        }
        useLayoutStore.setState(patch);
      },
    },
  ),
);

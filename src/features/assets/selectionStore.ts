import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { serverJsonStorage } from '@/lib/data/serverStorage';
import { SELECTION_STORAGE_KEY } from '@config/assets_config';

interface SelectionState {
  /** Project id → ids of assets ticked for the next generation (Reference Board checkboxes). */
  selected: Record<string, string[]>;
  /** Project id → the asset open in Preview and Inspector. */
  focused: Record<string, string | null>;

  toggle: (projectId: string, assetId: string) => void;
  setSelected: (projectId: string, assetIds: string[]) => void;
  /** Adds or removes `assetIds` from the selection. */
  setMany: (projectId: string, assetIds: string[], on: boolean) => void;
  clear: (projectId: string) => void;
  focus: (projectId: string, assetId: string | null) => void;
  /** Drops deleted assets from every selection. */
  forget: (assetIds: string[]) => void;
  forgetProject: (projectId: string) => void;
}

const without = (ids: string[] | undefined, drop: Set<string>) =>
  (ids ?? []).filter((id) => !drop.has(id));

/**
 * What's ticked and what's focused, per project. Panels share it instead of talking to each other
 * (Reference Board and Inspector write it; Generation, Preview, and Inspector read it).
 * Persisted, so ticks survive a reload. Rehydrated by the asset store's load().
 */
export const useSelectionStore = create<SelectionState>()(
  persist(
    (set) => ({
      selected: {},
      focused: {},

      toggle: (projectId, assetId) =>
        set((s) => {
          const current = s.selected[projectId] ?? [];
          const next = current.includes(assetId)
            ? current.filter((id) => id !== assetId)
            : [...current, assetId];
          return { selected: { ...s.selected, [projectId]: next } };
        }),

      setSelected: (projectId, assetIds) =>
        set((s) => ({ selected: { ...s.selected, [projectId]: [...new Set(assetIds)] } })),

      setMany: (projectId, assetIds, on) =>
        set((s) => {
          const current = s.selected[projectId] ?? [];
          const next = on
            ? [...new Set([...current, ...assetIds])]
            : without(current, new Set(assetIds));
          return { selected: { ...s.selected, [projectId]: next } };
        }),

      clear: (projectId) => set((s) => ({ selected: { ...s.selected, [projectId]: [] } })),

      focus: (projectId, assetId) =>
        set((s) => ({ focused: { ...s.focused, [projectId]: assetId } })),

      forget: (assetIds) =>
        set((s) => {
          const drop = new Set(assetIds);
          return {
            selected: Object.fromEntries(
              Object.entries(s.selected).map(([pid, ids]) => [pid, without(ids, drop)]),
            ),
            focused: Object.fromEntries(
              Object.entries(s.focused).map(([pid, id]) => [pid, id && drop.has(id) ? null : id]),
            ),
          };
        }),

      forgetProject: (projectId) =>
        set((s) => {
          const selected = { ...s.selected };
          const focused = { ...s.focused };
          delete selected[projectId];
          delete focused[projectId];
          return { selected, focused };
        }),
    }),
    {
      name: SELECTION_STORAGE_KEY,
      storage: serverJsonStorage(),
      partialize: ({ selected, focused }) => ({ selected, focused }),
      skipHydration: true,
    },
  ),
);

const EMPTY: string[] = [];

/** The ticked asset ids for a project (stable empty array when none). */
export function useSelectedIds(projectId: string): string[] {
  return useSelectionStore((s) => s.selected[projectId] ?? EMPTY);
}

export function useFocusedId(projectId: string): string | null {
  return useSelectionStore((s) => s.focused[projectId] ?? null);
}

import { z } from 'zod';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { serverJsonStorage } from '@/lib/data/serverStorage';
import {
  DESKTOP_PRESETS,
  DEVICE_PREVIEW_STORAGE_KEY,
  PHONE_PRESETS,
  PREVIEW_VIEW_IDS,
} from '@config/game_config';

/** The Device Preview's choices for a project. */
export const previewChoicesSchema = z.object({
  view: z.enum(PREVIEW_VIEW_IDS),
  phoneId: z.string(),
  /** The phone is turned sideways. */
  landscape: z.boolean(),
  desktopId: z.string(),
});
export type PreviewChoices = z.infer<typeof previewChoicesSchema>;

export const DEFAULT_PREVIEW_CHOICES: PreviewChoices = {
  view: 'both',
  phoneId: PHONE_PRESETS[0].id,
  landscape: false,
  desktopId: DESKTOP_PRESETS[0].id,
};

interface DevicePreviewState {
  byProject: Record<string, Partial<PreviewChoices>>;
  set: (projectId: string, patch: Partial<PreviewChoices>) => void;
}

/** Per-project Device Preview choices (saved in the database, so every browser shows the same). */
export const useDevicePreviewStore = create<DevicePreviewState>()(
  persist(
    (set) => ({
      byProject: {},
      set: (projectId, patch) =>
        set((s) => ({
          byProject: { ...s.byProject, [projectId]: { ...s.byProject[projectId], ...patch } },
        })),
    }),
    {
      name: DEVICE_PREVIEW_STORAGE_KEY,
      storage: serverJsonStorage(),
      partialize: ({ byProject }) => ({ byProject }),
      merge: (persisted, current) => {
        const stored = (persisted ?? {}) as { byProject?: unknown };
        const raw =
          stored.byProject && typeof stored.byProject === 'object' ? stored.byProject : {};
        const byProject = Object.fromEntries(
          Object.entries(raw).map(([id, c]) => [
            id,
            previewChoicesSchema.partial().safeParse(c).data ?? {},
          ]),
        );
        return { ...current, byProject };
      },
    },
  ),
);

/** A project's choices over the defaults; unknown devices fall back to the first preset. */
export function resolveChoices(stored: Partial<PreviewChoices> | undefined): PreviewChoices {
  const c = { ...DEFAULT_PREVIEW_CHOICES, ...stored };
  if (!PHONE_PRESETS.some((p) => p.id === c.phoneId)) c.phoneId = DEFAULT_PREVIEW_CHOICES.phoneId;
  if (!DESKTOP_PRESETS.some((p) => p.id === c.desktopId)) {
    c.desktopId = DEFAULT_PREVIEW_CHOICES.desktopId;
  }
  return c;
}

/** The scale that fits a `w`×`h` frame into `availW`×`availH`, never above `max`. */
export function frameScale(w: number, h: number, availW: number, availH: number, max: number) {
  if (w <= 0 || h <= 0 || availW <= 0 || availH <= 0) return 0;
  return Math.min(availW / w, availH / h, max);
}

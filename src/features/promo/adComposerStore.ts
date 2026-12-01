import { z } from 'zod';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { serverJsonStorage } from '@/lib/data/serverStorage';
import {
  AD_COMPOSER_STORAGE_KEY,
  AD_EXPORT_TYPES,
  AD_LAYOUT_IDS,
  AD_TEXT_MAX,
  AD_THEME_IDS,
  PROMO_FORMAT_IDS,
} from '@config/promo_config';

/** The Ad Composer's fields for a project. */
export const adDraftSchema = z.object({
  formatId: z.enum(PROMO_FORMAT_IDS),
  layoutId: z.enum(AD_LAYOUT_IDS),
  themeId: z.enum(AD_THEME_IDS),
  headline: z.string().max(AD_TEXT_MAX.headline),
  subline: z.string().max(AD_TEXT_MAX.subline),
  cta: z.string().max(AD_TEXT_MAX.cta),
  exportType: z.enum(AD_EXPORT_TYPES.map((t) => t.id) as ['png', 'jpg']),
});
export type AdDraft = z.infer<typeof adDraftSchema>;

interface AdComposerState {
  drafts: Record<string, Partial<AdDraft>>;
  setDraft: (projectId: string, patch: Partial<AdDraft>) => void;
}

/** The Ad Composer's fields, per project. Persisted per browser (localStorage until Phase 9). */
export const useAdComposerStore = create<AdComposerState>()(
  persist(
    (set) => ({
      drafts: {},
      setDraft: (projectId, patch) =>
        set((s) => ({
          drafts: { ...s.drafts, [projectId]: { ...s.drafts[projectId], ...patch } },
        })),
    }),
    {
      name: AD_COMPOSER_STORAGE_KEY,
      storage: serverJsonStorage(),
      partialize: ({ drafts }) => ({ drafts }),
      merge: (persisted, current) => {
        const stored = (persisted ?? {}) as { drafts?: unknown };
        const raw = stored.drafts && typeof stored.drafts === 'object' ? stored.drafts : {};
        const drafts = Object.fromEntries(
          Object.entries(raw).map(([id, d]) => [
            id,
            adDraftSchema.partial().safeParse(d).data ?? {},
          ]),
        );
        return { ...current, drafts };
      },
    },
  ),
);

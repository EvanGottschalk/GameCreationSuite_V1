import { z } from 'zod';
import { CATEGORY_LIMITS, DEFAULT_CATEGORY_ID } from '@config/asset_categories_config';
import {
  DESKTOP_CONTROL_IDS,
  GAME_TYPE_IDS,
  MOBILE_CONTROL_IDS,
  ORIENTATION_IDS,
  PLATFORM_FOCUS_IDS,
  UI_SIZE_IDS,
} from '@config/game_platform_config';
import { EXPORT_LIMITS, EXPORT_TARGET_IDS, HEX_COLOR_PATTERN } from '@config/export_config';
import { PROJECT_LIMITS } from '@config/projects_config';

export const mobileProfileSchema = z.object({
  orientation: z.enum(ORIENTATION_IDS),
  controls: z.enum(MOBILE_CONTROL_IDS),
  size: z.enum(UI_SIZE_IDS),
  safeArea: z.boolean(),
});
export const desktopProfileSchema = z.object({
  orientation: z.enum(ORIENTATION_IDS),
  controls: z.enum(DESKTOP_CONTROL_IDS),
  size: z.enum(UI_SIZE_IDS),
});

/**
 * What Project Settings → Export collects. Values are only checked for shape here; the store
 * checklist (src/lib/export/checklist.ts) explains what's wrong with them.
 */
export const exportSettingsSchema = z.object({
  targets: z.array(z.enum(EXPORT_TARGET_IDS)),
  appName: z.string().max(EXPORT_LIMITS.appNameMax * 4),
  bundleId: z.string().max(EXPORT_LIMITS.idMax),
  applicationId: z.string().max(EXPORT_LIMITS.idMax),
  version: z.string().max(EXPORT_LIMITS.idMax),
  buildNumber: z.number().int().min(0).max(EXPORT_LIMITS.buildNumberMax),
  iconAssetId: z.string().nullable(),
  splashAssetId: z.string().nullable(),
  backgroundColor: z.string().regex(HEX_COLOR_PATTERN),
  privacyPolicyUrl: z.string().max(EXPORT_LIMITS.urlMax),
});
export type ExportSettings = z.infer<typeof exportSettingsSchema>;

export const customCategorySchema = z.object({
  id: z.string().min(1),
  label: z.string().trim().min(1).max(CATEGORY_LIMITS.labelMax),
  summary: z.string().max(CATEGORY_LIMITS.summaryMax),
  aiDescription: z.string().trim().min(1).max(CATEGORY_LIMITS.aiDescriptionMax),
});
export type CustomCategory = z.infer<typeof customCategorySchema>;

export const projectSettingsSchema = z.object({
  defaultCategoryId: z.string().min(1),
  /** Built-in category id → replacement AI description for this project. */
  categoryOverrides: z.record(z.string(), z.string().max(CATEGORY_LIMITS.aiDescriptionMax)),
  customCategories: z.array(customCategorySchema),
  /** Output kind → model id. Filled in by the model picker (Phase 6). */
  modelOverrides: z.record(z.string(), z.string()),
  /** The game's UI profiles; unset values follow the Platform Focus (Phase 7). */
  gameProfiles: z
    .object({ mobile: mobileProfileSchema.partial(), desktop: desktopProfileSchema.partial() })
    .default({ mobile: {}, desktop: {} }),
  /** Export details (Phase 8); unset values have defaults (src/lib/export/settings.ts). */
  export: exportSettingsSchema.partial().default({}),
});
export type ProjectSettings = z.infer<typeof projectSettingsSchema>;

export const projectSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(PROJECT_LIMITS.nameMax),
  description: z.string().max(PROJECT_LIMITS.descriptionMax),
  tags: z.array(z.string().trim().min(1).max(PROJECT_LIMITS.tagMax)).max(PROJECT_LIMITS.tagsMax),
  /** Asset id of the cover image. Set once assets exist (Phase 5). */
  coverAssetId: z.string().nullable(),
  gameType: z.enum(GAME_TYPE_IDS),
  platformFocus: z.enum(PLATFORM_FOCUS_IDS),
  settings: projectSettingsSchema,
  archived: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Project = z.infer<typeof projectSchema>;

/** What the Create Project form collects. */
export const newProjectSchema = projectSchema.pick({
  name: true,
  description: true,
  tags: true,
  gameType: true,
  platformFocus: true,
});
export type NewProject = z.infer<typeof newProjectSchema>;

/** Fields Project Settings (and the Inspector's "Use as project cover") can change. */
export type ProjectPatch = Partial<
  Pick<
    Project,
    'name' | 'description' | 'tags' | 'platformFocus' | 'settings' | 'archived' | 'coverAssetId'
  >
>;

/** ProjectPatch as a schema, for requests to PATCH /api/projects/<id>. Unknown fields are refused. */
export const projectPatchSchema = projectSchema
  .pick({
    name: true,
    description: true,
    tags: true,
    platformFocus: true,
    settings: true,
    archived: true,
    coverAssetId: true,
  })
  .partial()
  .strict();

export function defaultProjectSettings(): ProjectSettings {
  return {
    defaultCategoryId: DEFAULT_CATEGORY_ID,
    categoryOverrides: {},
    customCategories: [],
    modelOverrides: {},
    gameProfiles: { mobile: {}, desktop: {} },
    export: {},
  };
}

/** Lowercases, trims, and de-duplicates tags, keeping the first spelling's order. */
export function normalizeTags(tags: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of tags) {
    const tag = raw.trim().toLowerCase().slice(0, PROJECT_LIMITS.tagMax);
    if (tag && !seen.has(tag)) {
      seen.add(tag);
      out.push(tag);
    }
  }
  return out.slice(0, PROJECT_LIMITS.tagsMax);
}

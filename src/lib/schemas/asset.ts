import { z } from 'zod';
import { ASSET_KINDS, ASSET_LIMITS, ASSET_PURPOSES, ASSET_SOURCES } from '@config/assets_config';
import { PROJECT_LIMITS } from '@config/projects_config';

/** A file in the StorageService. `key` is `<projectId>/<uuid>.<ext>` (see src/lib/files/fileKeys.ts). */
export const fileRefSchema = z.object({
  key: z.string().min(1),
  mimeType: z.string().min(1),
  size: z.number().int().nonnegative(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  durationMs: z.number().nonnegative().optional(),
});
export type FileRef = z.infer<typeof fileRefSchema>;

/** What produced a generated asset. Filled in by the generation pipeline. */
export const lineageSchema = z.object({
  /** The references that were sent (notes, images, and described videos), in order. */
  inputAssetIds: z.array(z.string()),
  /** Model id (config/providers_config.ts) and the fal.ai endpoint it ran on. */
  model: z.string().optional(),
  endpoint: z.string().optional(),
  prompt: z.string().optional(),
  /** The provider's request id. */
  jobId: z.string().optional(),
});
export type Lineage = z.infer<typeof lineageSchema>;

const assetFields = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  name: z.string().trim().min(1).max(ASSET_LIMITS.nameMax),
  /** The asset's own description, added to prompts that use it. */
  description: z.string().max(ASSET_LIMITS.descriptionMax),
  purpose: z.enum(ASSET_PURPOSES),
  /** Game assets: a category id (built-in or custom), or null for none. */
  categoryId: z.string().nullable(),
  /** Promotional assets: the promo type (Phase 6b). */
  promoType: z.string().nullable(),
  tags: z.array(z.string().trim().min(1).max(PROJECT_LIMITS.tagMax)).max(PROJECT_LIMITS.tagsMax),
  kind: z.enum(ASSET_KINDS),
  /** Notes only. */
  text: z.string().max(ASSET_LIMITS.textMax).nullable(),
  /** Images, videos, and animations. */
  file: fileRefSchema.nullable(),
  source: z.enum(ASSET_SOURCES),
  lineage: lineageSchema.nullable(),
  /** Shown on the Reference Board (uploads and notes start there; "Use as reference" adds others). */
  onReferenceBoard: z.boolean(),
  /** Consistency aid: references ticked automatically whenever this asset is regenerated. */
  pinnedReferenceIds: z.array(z.string()).default([]),
  createdAt: z.string(),
  updatedAt: z.string(),
});

/** Notes need text; every other kind needs a file. */
function checkContent(asset: { kind: string; text: string | null; file: FileRef | null }) {
  return asset.kind === 'text' ? !!asset.text?.trim() : !!asset.file;
}
const contentMessage = { message: 'Notes need text and other kinds need a file.' };

export const assetSchema = assetFields.refine(checkContent, contentMessage);
export type Asset = z.infer<typeof assetSchema>;

/** Everything except the fields the repository fills in. */
export const newAssetSchema = assetFields
  .omit({ id: true, createdAt: true, updatedAt: true })
  .refine(checkContent, contentMessage);
// The input type, so `pinnedReferenceIds` may be left out (it defaults to none).
export type NewAsset = z.input<typeof newAssetSchema>;

/**
 * Fields the Inspector and board can change (`lineage` and `pinnedReferenceIds` are also remapped
 * when a project is duplicated).
 */
export type AssetPatch = Partial<
  Pick<
    Asset,
    | 'name'
    | 'description'
    | 'purpose'
    | 'categoryId'
    | 'promoType'
    | 'tags'
    | 'text'
    | 'onReferenceBoard'
    | 'lineage'
    | 'pinnedReferenceIds'
  >
>;

/** AssetPatch as a schema, for requests to PATCH /api/assets/<id>. Unknown fields are refused. */
export const assetPatchSchema = assetFields
  .pick({
    name: true,
    description: true,
    purpose: true,
    categoryId: true,
    promoType: true,
    tags: true,
    text: true,
    onReferenceBoard: true,
    lineage: true,
    pinnedReferenceIds: true,
  })
  .partial()
  .strict();

/** A note's display name: its title, else its first few words. */
export function noteName(title: string, text: string): string {
  const trimmed = title.trim();
  if (trimmed) return trimmed.slice(0, ASSET_LIMITS.nameMax);
  const words = text.trim().split(/\s+/).slice(0, ASSET_LIMITS.noteNameWords).join(' ');
  return words.slice(0, ASSET_LIMITS.nameMax);
}

/** An uploaded file's display name: the filename without its extension. */
export function fileDisplayName(filename: string): string {
  const base = filename.replace(/\.[^.]+$/, '').trim() || filename;
  return base.slice(0, ASSET_LIMITS.nameMax);
}

import {
  ASPECT_RATIO_IDS,
  DEFAULT_ASPECT_RATIO,
  DEFAULT_SEAMLESS_LOOP,
  DEFAULT_VIDEO_SECONDS,
  GENERATION_LIMITS,
  GENERATION_PANEL_TEXT,
  OUTPUT_TYPES,
  type AspectRatioId,
} from '@config/generation_config';
import {
  COPY_KIND_IDS,
  DEFAULT_COPY_KIND_ID,
  DEFAULT_PROMO_PLATFORM_ID,
  DEFAULT_PROMO_TYPE_ID,
  defaultPromoFormat,
  PLATFORM_FOCUS_CTA,
  PROMO_PANEL_TEXT,
  PROMO_PLATFORM_IDS,
  PROMO_TYPE_IDS,
  promoFormatById,
  promoPlatformById,
  promoTypeById,
  type PromoFormat,
} from '@config/promo_config';
import type { ModelInfo } from '@config/providers_config';
import type { ResolvedCategory } from '@/features/projects/categories';
import {
  buildCopyPrompt,
  buildPrompt,
  copyInputFromRequest,
  promptInputFromRequest,
  type BuiltPrompt,
} from '@/lib/generation/promptBuilder';
import { makesExactly, maxReferenceImages, pickEndpoint } from '@/lib/models';
import type { Asset } from '@/lib/schemas/asset';
import {
  copyRequestSchema,
  generateRequestSchema,
  type CopyRequest,
  type GenerateRequest,
  type GenerationDraft,
  type PromoContext,
} from '@/lib/schemas/generation';
import type { Project } from '@/lib/schemas/project';

const text = GENERATION_PANEL_TEXT;
const promoText = PROMO_PANEL_TEXT;

export type { GenerationDraft };

export function defaultDraft(project: Project): GenerationDraft {
  const promoType = promoTypeById(DEFAULT_PROMO_TYPE_ID)!;
  return {
    purpose: 'game',
    categoryId: project.settings.defaultCategoryId,
    promoTypeId: promoType.id,
    formatId: defaultPromoFormat(promoType, project.platformFocus),
    platformId: DEFAULT_PROMO_PLATFORM_ID,
    copyKindId: DEFAULT_COPY_KIND_ID,
    outputType: 'image',
    models: {},
    aspectRatio: DEFAULT_ASPECT_RATIO,
    durationSeconds: DEFAULT_VIDEO_SECONDS,
    loop: DEFAULT_SEAMLESS_LOOP,
    message: '',
    basedOnAssetId: null,
  };
}

/** Output types offered for a draft: by purpose, or by the promo type in Promotional mode. */
export function outputTypesFor(draft: Pick<GenerationDraft, 'purpose' | 'promoTypeId'>) {
  if (draft.purpose === 'promo') {
    const outputs = promoTypeById(draft.promoTypeId)?.outputs ?? [];
    return OUTPUT_TYPES.filter((t) => outputs.includes(t.id));
  }
  return OUTPUT_TYPES.filter((t) => t.purposes.includes('game'));
}

/**
 * The stored form over the defaults, with every choice made valid: a value that no longer exists
 * (or doesn't fit the purpose or promo type) falls back to the default.
 */
export function normalizeDraft(
  stored: Partial<GenerationDraft> | undefined,
  project: Project,
): GenerationDraft {
  const base = defaultDraft(project);
  const d = { ...base, ...stored };
  if (!PROMO_TYPE_IDS.includes(d.promoTypeId)) d.promoTypeId = base.promoTypeId;
  if (!PROMO_PLATFORM_IDS.includes(d.platformId)) d.platformId = base.platformId;
  if (!COPY_KIND_IDS.includes(d.copyKindId)) d.copyKindId = base.copyKindId;
  if (!ASPECT_RATIO_IDS.includes(d.aspectRatio)) d.aspectRatio = base.aspectRatio;

  const offered = outputTypesFor(d).filter((t) => t.available);
  if (!offered.some((t) => t.id === d.outputType)) d.outputType = offered[0]?.id ?? 'image';

  const promoType = promoTypeById(d.promoTypeId)!;
  if (!d.formatId || !promoType.formats.includes(d.formatId)) {
    d.formatId = defaultPromoFormat(promoType, project.platformFocus);
  }
  return d;
}

/** The format a promotional draft uses (null for ad copy and game assets). */
export function draftFormat(draft: GenerationDraft): PromoFormat | null {
  return draft.purpose === 'promo' && draft.outputType !== 'text'
    ? (promoFormatById(draft.formatId) ?? null)
    : null;
}

/** What the prompt is told about a promotional draft. */
export function promoContext(draft: GenerationDraft, project: Project): PromoContext {
  const type = promoTypeById(draft.promoTypeId)!;
  const format = draftFormat(draft);
  const platform = draft.platformId === 'any' ? null : promoPlatformById(draft.platformId);
  return {
    type: { label: type.label, description: type.aiDescription },
    format: format ? { label: format.label, usedFor: format.usedFor } : null,
    platform: platform ? { label: platform.label } : null,
    cta: PLATFORM_FOCUS_CTA[project.platformFocus],
  };
}

export interface GenerationContext {
  project: Project;
  /** The project's assets. */
  assets: Asset[];
  /** Ticked ids, in the order they were ticked. */
  selectedIds: string[];
  /** A normalized draft (normalizeDraft). */
  draft: GenerationDraft;
  model: ModelInfo | undefined;
  categories: ResolvedCategory[];
}

/** What Generate sends: an image or video job, or ad copy. */
export type PreparedRequest =
  { kind: 'generate'; body: GenerateRequest } | { kind: 'copy'; body: CopyRequest };

export interface PreparedGeneration {
  /** Null when Generate can't run; `problem` says why. */
  request: PreparedRequest | null;
  problem: string | null;
  /** What will happen that the user may not expect (images cut, text only, start frame). */
  hints: string[];
  /** References that will be sent: notes, attached images, described videos. */
  inputAssetIds: string[];
  /** The prompt as the server will build it (for "Show prompt"). */
  preview: BuiltPrompt | null;
}

const ratio = (id: AspectRatioId) => {
  const [w, h] = id.split(':').map(Number);
  return w / h;
};

/**
 * Turns the panel's state into the request for POST /api/generate (or /api/copy for ad copy).
 * Pure, so the rules (which images are sent, what's missing) are unit-tested and the same on every
 * render.
 */
export function prepareGeneration(ctx: GenerationContext): PreparedGeneration {
  const { project, draft, model } = ctx;
  const promo = draft.purpose === 'promo';
  const byId = new Map(ctx.assets.map((a) => [a.id, a]));
  const ticked = ctx.selectedIds.flatMap((id) => byId.get(id) ?? []);
  const notes = ticked.filter((a) => a.kind === 'text' && a.text?.trim());
  const images = ticked.filter((a) => a.kind === 'image' && a.file);
  const videos = ticked.filter((a) => a.kind === 'video');
  const category = promo ? null : (ctx.categories.find((c) => c.id === draft.categoryId) ?? null);
  const basedOn = draft.basedOnAssetId ? (byId.get(draft.basedOnAssetId) ?? null) : null;
  const format = draftFormat(draft);
  const aspectRatio: AspectRatioId = format ? format.aspectRatio : draft.aspectRatio;

  const empty = (problem: string): PreparedGeneration => ({
    request: null,
    problem,
    hints: [],
    inputAssetIds: [],
    preview: null,
  });
  if (!model) return empty(text.needsInput);

  const picked = pickEndpoint(model, images.length, draft.outputType);
  if (!picked) return empty(text.needsImage);
  const sent = images.slice(0, picked.imagesUsed);
  const max = maxReferenceImages(model, draft.outputType);

  const hints: string[] = [];
  if (draft.outputType === 'text') {
    if (sent.length) hints.push(promoText.imagesForCopy(sent.length));
  } else if (draft.outputType === 'video_loop' && sent[0]) {
    hints.push(text.startFrame(sent[0].name, images.length - sent.length));
  } else if (draft.outputType === 'video') {
    hints.push(sent[0] ? promoText.commercialStart(sent[0].name) : promoText.commercialTextOnly);
  } else if (images.length > sent.length) {
    hints.push(text.imagesCapped(model.label, max, images.length));
  } else if (sent.length === 0 && max > 0) {
    hints.push(text.textOnly);
  }
  if (
    format &&
    draft.outputType === 'image' &&
    (!makesExactly(model, picked.endpoint, aspectRatio) ||
      Math.abs(format.width / format.height - ratio(aspectRatio)) > 0.01)
  ) {
    hints.push(promoText.cropHint(format.label));
  }
  if (videos.length) hints.push(text.videosDescribed);

  const cap = <T>(list: T[], n: number) => list.slice(0, n);
  const message = draft.message.trim().slice(0, GENERATION_LIMITS.messageMax);
  const projectFields = {
    name: project.name,
    description: project.description,
    gameType: project.gameType,
    platformFocus: project.platformFocus,
  };
  const noteRefs = cap(notes, GENERATION_LIMITS.notesMax).map((a) => ({
    name: a.name,
    text: a.text!,
  }));
  const imageRefs = cap(sent, GENERATION_LIMITS.imagesMax).map((a) => ({
    name: a.name,
    description: a.description,
    fileKey: a.file!.key,
  }));
  const videoRefs = cap(videos, GENERATION_LIMITS.videosMax).map((a) => ({
    name: a.name,
    description: a.description,
  }));
  const inputAssetIds = [...notes, ...sent, ...videos].map((a) => a.id);
  const context = promo ? promoContext(draft, project) : null;

  // Ad copy goes to Claude.
  if (draft.outputType === 'text') {
    const body: CopyRequest = {
      projectId: project.id,
      modelId: model.id,
      copyKindId: draft.copyKindId,
      message,
      project: projectFields,
      promo: context ?? promoContext(draft, project),
      notes: noteRefs,
      images: imageRefs,
      videos: videoRefs,
    };
    const parsed = copyRequestSchema.safeParse(body);
    return {
      request: parsed.success ? { kind: 'copy', body } : null,
      problem: parsed.success ? null : text.needsInput,
      hints,
      inputAssetIds,
      preview: parsed.success
        ? buildCopyPrompt(copyInputFromRequest(parsed.data, sent.length), model.promptMaxChars)
        : null,
    };
  }

  const body: GenerateRequest = {
    projectId: project.id,
    modelId: model.id,
    outputType: draft.outputType,
    aspectRatio,
    durationSeconds: model.video ? draft.durationSeconds : undefined,
    loop: draft.outputType === 'video_loop' && draft.loop,
    message,
    category: category ? { label: category.label, description: category.aiDescription } : null,
    project: projectFields,
    promo: context,
    basedOn: basedOn ? { name: basedOn.name, description: basedOn.description } : null,
    notes: noteRefs,
    images: imageRefs,
    videos: videoRefs,
  };

  // Promos can work from the project alone; game assets need something to go on.
  const hasInput =
    promo || !!(body.message || notes.length || sent.length || videos.length || basedOn);
  const parsed = generateRequestSchema.safeParse(body);
  const preview = parsed.success
    ? buildPrompt(promptInputFromRequest(parsed.data, sent.length), model.promptMaxChars)
    : null;
  return {
    request: hasInput && parsed.success ? { kind: 'generate', body } : null,
    problem: hasInput ? null : text.needsInput,
    hints,
    inputAssetIds,
    preview,
  };
}

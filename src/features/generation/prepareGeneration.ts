import {
  DEFAULT_ASPECT_RATIO,
  DEFAULT_SEAMLESS_LOOP,
  DEFAULT_VIDEO_SECONDS,
  GENERATION_LIMITS,
  GENERATION_PANEL_TEXT,
} from '@config/generation_config';
import type { ModelInfo } from '@config/providers_config';
import type { ResolvedCategory } from '@/features/projects/categories';
import {
  buildPrompt,
  promptInputFromRequest,
  type BuiltPrompt,
} from '@/lib/generation/promptBuilder';
import { maxReferenceImages, pickEndpoint } from '@/lib/models';
import type { Asset } from '@/lib/schemas/asset';
import {
  generateRequestSchema,
  type GenerateRequest,
  type GenerationDraft,
} from '@/lib/schemas/generation';
import type { Project } from '@/lib/schemas/project';

const text = GENERATION_PANEL_TEXT;

export type { GenerationDraft };

export function defaultDraft(project: Project): GenerationDraft {
  return {
    categoryId: project.settings.defaultCategoryId,
    outputType: 'image',
    models: {},
    aspectRatio: DEFAULT_ASPECT_RATIO,
    durationSeconds: DEFAULT_VIDEO_SECONDS,
    loop: DEFAULT_SEAMLESS_LOOP,
    message: '',
    basedOnAssetId: null,
  };
}

export interface GenerationContext {
  project: Project;
  /** The project's assets. */
  assets: Asset[];
  /** Ticked ids, in the order they were ticked. */
  selectedIds: string[];
  draft: GenerationDraft;
  model: ModelInfo | undefined;
  categories: ResolvedCategory[];
}

export interface PreparedGeneration {
  /** Null when Generate can't run; `problem` says why. */
  body: GenerateRequest | null;
  problem: string | null;
  /** What will happen that the user may not expect (images cut, text only, start frame). */
  hints: string[];
  /** References that will be sent: notes, attached images, described videos. */
  inputAssetIds: string[];
  /** The prompt as the server will build it (for "Show prompt"). */
  preview: BuiltPrompt | null;
}

/**
 * Turns the panel's state into the request for POST /api/generate. Pure, so the rules (which
 * images are sent, what's missing) are unit-tested and the same on every render.
 */
export function prepareGeneration(ctx: GenerationContext): PreparedGeneration {
  const { project, draft, model } = ctx;
  const byId = new Map(ctx.assets.map((a) => [a.id, a]));
  const ticked = ctx.selectedIds.flatMap((id) => byId.get(id) ?? []);
  const notes = ticked.filter((a) => a.kind === 'text' && a.text?.trim());
  const images = ticked.filter((a) => a.kind === 'image' && a.file);
  const videos = ticked.filter((a) => a.kind === 'video');
  const category = ctx.categories.find((c) => c.id === draft.categoryId) ?? null;
  const basedOn = draft.basedOnAssetId ? (byId.get(draft.basedOnAssetId) ?? null) : null;

  const empty = (problem: string): PreparedGeneration => ({
    body: null,
    problem,
    hints: [],
    inputAssetIds: [],
    preview: null,
  });
  if (!model) return empty(text.needsInput);

  const picked = pickEndpoint(model, images.length);
  if (!picked) return empty(text.needsImage);
  const sent = images.slice(0, picked.imagesUsed);

  const hints: string[] = [];
  if (draft.outputType === 'video_loop' && sent[0]) {
    hints.push(text.startFrame(sent[0].name, images.length - sent.length));
  } else if (images.length > sent.length) {
    hints.push(text.imagesCapped(model.label, maxReferenceImages(model), images.length));
  } else if (sent.length === 0 && maxReferenceImages(model) > 0) {
    hints.push(text.textOnly);
  }
  if (videos.length) hints.push(text.videosDescribed);

  const cap = <T>(list: T[], max: number) => list.slice(0, max);
  const body: GenerateRequest = {
    projectId: project.id,
    modelId: model.id,
    outputType: draft.outputType,
    aspectRatio: draft.aspectRatio,
    durationSeconds: model.video ? draft.durationSeconds : undefined,
    loop: draft.loop,
    message: draft.message.trim().slice(0, GENERATION_LIMITS.messageMax),
    category: category ? { label: category.label, description: category.aiDescription } : null,
    project: {
      name: project.name,
      description: project.description,
      gameType: project.gameType,
      platformFocus: project.platformFocus,
    },
    basedOn: basedOn ? { name: basedOn.name, description: basedOn.description } : null,
    notes: cap(notes, GENERATION_LIMITS.notesMax).map((a) => ({ name: a.name, text: a.text! })),
    images: cap(sent, GENERATION_LIMITS.imagesMax).map((a) => ({
      name: a.name,
      description: a.description,
      fileKey: a.file!.key,
    })),
    videos: cap(videos, GENERATION_LIMITS.videosMax).map((a) => ({
      name: a.name,
      description: a.description,
    })),
  };

  const hasInput = !!(body.message || notes.length || sent.length || videos.length || basedOn);
  const parsed = generateRequestSchema.safeParse(body);
  const preview = parsed.success
    ? buildPrompt(promptInputFromRequest(parsed.data, sent.length), model.promptMaxChars)
    : null;
  return {
    body: hasInput && parsed.success ? body : null,
    problem: hasInput ? null : text.needsInput,
    hints,
    inputAssetIds: [...notes, ...sent, ...videos].map((a) => a.id),
    preview,
  };
}

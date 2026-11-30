import { GAME_TYPES, PLATFORM_FOCUSES } from '@config/game_platform_config';
import { GENERATION_LIMITS, PROMPT_TEMPLATE, type OutputTypeId } from '@config/generation_config';
import { COPY_PROMPT, copyKindById, PROMO_PROMPT } from '@config/promo_config';
import type {
  ParsedCopyRequest,
  ParsedGenerateRequest,
  PromoContext,
} from '@/lib/schemas/generation';

// The Prompt Builder: turns the ticked references, the category (or promo type), the project, and
// the user's instructions into one prompt. Pure, so the server (which sends it) and the Generation
// panel (which previews it) build exactly the same text.

interface Described {
  name: string;
  description: string;
}

export interface PromptInput {
  outputType: OutputTypeId;
  /** Video loops: end on the first frame. */
  loop: boolean;
  message: string;
  category: { label: string; description: string } | null;
  /** Promotional mode (the category is then unused). */
  promo: PromoContext | null;
  project: { name: string; description: string; gameType: string; platform: string };
  basedOn: Described | null;
  notes: { name: string; text: string }[];
  /** Only the images that are attached, in order. */
  images: Described[];
  videos: Described[];
}

/** Ad copy: what Claude is asked to write. */
export interface CopyPromptInput {
  kind: { label: string; instructions: string };
  message: string;
  promo: PromoContext;
  project: PromptInput['project'];
  notes: PromptInput['notes'];
  images: Described[];
  videos: Described[];
}

export interface BuiltPrompt {
  prompt: string;
  /** True if notes (or, as a last resort, the end of the prompt) were cut to fit. */
  shortened: boolean;
}

const t = PROMPT_TEMPLATE;
const p = PROMO_PROMPT;

function clip(text: string, max: number): string {
  const clean = text.trim().replace(/\s+/g, ' ');
  return clean.length <= max
    ? clean
    : `${clean.slice(0, Math.max(0, max - 1)).trimEnd()}${t.ellipsis}`;
}

/** A note's title is left out when it's just the note's first words (notes without a title). */
function noteTitle(name: string, text: string): string | null {
  return text.trim().startsWith(name.trim()) ? null : name.trim();
}

function gameLine(project: PromptInput['project']): string {
  return t.game(project.name, project.gameType, project.platform, project.description.trim());
}

function imageList(heading: string, images: Described[]): string[] {
  return [heading, ...images.map((img, i) => t.image(i + 1, img.name, img.description.trim()))];
}

function notesSection(notes: PromptInput['notes'], noteChars: number): string | null {
  if (!notes.length) return null;
  return [
    t.notesHeading,
    ...notes.map((n, i) => {
      const title = noteTitle(n.name, n.text);
      // At 0 characters only the title (or first words) is kept.
      const body = noteChars > 0 ? clip(n.text, noteChars) : '';
      return t.note(i + 1, body ? title : null, body || n.name);
    }),
  ].join('\n');
}

function videosSection(videos: Described[]): string | null {
  if (!videos.length) return null;
  return [t.videosHeading, ...videos.map((v) => t.video(v.name, v.description.trim()))].join('\n');
}

/** Where and how a promo runs: its type's meaning, format, and platform. */
function promoSections(promo: PromoContext): string[] {
  const out = [p.type(promo.type.label, promo.type.description.trim())];
  if (promo.format) out.push(p.format(promo.format.label, promo.format.usedFor));
  if (promo.platform) out.push(p.platform(promo.platform.label));
  return out;
}

function sections(input: PromptInput, noteChars: number): string[] {
  const out: (string | null)[] = [];
  const { promo } = input;
  if (promo) {
    const task = p.task[input.outputType] ?? p.task.image!;
    out.push(task(promo.type.label, input.project.name));
  } else {
    const task = t.task[input.outputType] ?? t.task.image!;
    out.push(task(input.category?.label ?? null));
  }
  if (input.message.trim()) out.push(t.request(input.message.trim()));
  if (promo) out.push(...promoSections(promo));
  else if (input.category?.description.trim()) {
    out.push(t.category(input.category.label, input.category.description.trim()));
  }
  out.push(gameLine(input.project));
  if (input.basedOn) out.push(t.basedOn(input.basedOn.name, input.basedOn.description.trim()));
  if (input.images.length) {
    const guidance = !promo
      ? [t.consistency]
      : input.outputType === 'video'
        ? [p.references, p.startFrame]
        : [p.references];
    out.push([...imageList(t.imagesHeading, input.images), ...guidance].join('\n'));
  }
  out.push(notesSection(input.notes, noteChars));
  out.push(videosSection(input.videos));
  if (input.outputType === 'video_loop' && input.loop) out.push(t.loop);
  // Image models render words poorly; promo text is added in the Ad Composer.
  if (promo && input.outputType === 'image') out.push(p.noText);
  return out.filter((s): s is string => !!s);
}

function fit(build: (noteChars: number) => string[], maxChars: number): BuiltPrompt {
  const full = build(Number.POSITIVE_INFINITY).join('\n\n');
  if (full.length <= maxChars) return { prompt: full, shortened: false };
  for (const step of GENERATION_LIMITS.noteCharSteps) {
    const prompt = build(step).join('\n\n');
    if (prompt.length <= maxChars) return { prompt, shortened: true };
  }
  return { prompt: clip(build(0).join('\n\n'), maxChars), shortened: true };
}

/**
 * Builds the prompt, at most `maxChars` long. When it's too long, notes are shortened step by step
 * (GENERATION_LIMITS.noteCharSteps); if it still doesn't fit, the end is cut.
 */
export function buildPrompt(input: PromptInput, maxChars: number): BuiltPrompt {
  return fit((noteChars) => sections(input, noteChars), maxChars);
}

function copySections(input: CopyPromptInput, noteChars: number): string[] {
  const { promo } = input;
  const out: (string | null)[] = [COPY_PROMPT.task(input.kind.label, input.kind.instructions)];
  if (input.message.trim()) out.push(COPY_PROMPT.request(input.message.trim()));
  out.push(gameLine(input.project));
  out.push(COPY_PROMPT.promoType(promo.type.label, promo.type.description.trim()));
  if (promo.format) out.push(p.format(promo.format.label, promo.format.usedFor));
  if (promo.platform) out.push(COPY_PROMPT.platform(promo.platform.label));
  if (promo.cta) out.push(COPY_PROMPT.cta(promo.cta));
  if (input.images.length) {
    out.push(imageList(COPY_PROMPT.imagesNote(input.images.length), input.images).join('\n'));
  }
  out.push(notesSection(input.notes, noteChars));
  out.push(videosSection(input.videos));
  return out.filter((s): s is string => !!s);
}

/** The prompt for ad copy, at most `maxChars` long (shortened like buildPrompt). */
export function buildCopyPrompt(input: CopyPromptInput, maxChars: number): BuiltPrompt {
  return fit((noteChars) => copySections(input, noteChars), maxChars);
}

function projectForPrompt(project: ParsedGenerateRequest['project']): PromptInput['project'] {
  const gameType = GAME_TYPES.find((g) => g.id === project.gameType)?.label ?? '';
  const platform = PLATFORM_FOCUSES.find((o) => o.id === project.platformFocus)?.label ?? '';
  return { ...project, gameType, platform };
}

/** The Prompt Builder's input for a request, with `imagesUsed` of its images attached. */
export function promptInputFromRequest(
  req: ParsedGenerateRequest,
  imagesUsed: number,
): PromptInput {
  return {
    outputType: req.outputType,
    loop: req.outputType === 'video_loop' && req.loop,
    message: req.message,
    category: req.promo ? null : req.category,
    promo: req.promo,
    project: projectForPrompt(req.project),
    basedOn: req.basedOn,
    notes: req.notes,
    images: req.images.slice(0, imagesUsed),
    videos: req.videos,
  };
}

/** The ad copy prompt's input for a request, with `imagesUsed` of its images attached. */
export function copyInputFromRequest(req: ParsedCopyRequest, imagesUsed: number): CopyPromptInput {
  const kind = copyKindById(req.copyKindId)!;
  return {
    kind: { label: kind.label, instructions: kind.instructions },
    message: req.message,
    promo: req.promo,
    project: projectForPrompt(req.project),
    notes: req.notes,
    images: req.images.slice(0, imagesUsed),
    videos: req.videos,
  };
}

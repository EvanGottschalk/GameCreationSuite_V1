import { GAME_TYPES, PLATFORM_FOCUSES } from '@config/game_platform_config';
import { GENERATION_LIMITS, PROMPT_TEMPLATE, type OutputTypeId } from '@config/generation_config';
import type { ParsedGenerateRequest } from '@/lib/schemas/generation';

// The Prompt Builder: turns the ticked references, the category, the project, and the user's
// instructions into one prompt. Pure, so the server (which sends it) and the Generation panel
// (which previews it) build exactly the same text.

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
  project: { name: string; description: string; gameType: string; platform: string };
  basedOn: Described | null;
  notes: { name: string; text: string }[];
  /** Only the images that are attached, in order. */
  images: Described[];
  videos: Described[];
}

export interface BuiltPrompt {
  prompt: string;
  /** True if notes (or, as a last resort, the end of the prompt) were cut to fit. */
  shortened: boolean;
}

const t = PROMPT_TEMPLATE;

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

function sections(input: PromptInput, noteChars: number): string[] {
  const out: string[] = [];
  const task = t.task[input.outputType] ?? t.task.image!;
  out.push(task(input.category?.label ?? null));
  if (input.message.trim()) out.push(t.request(input.message.trim()));
  if (input.category?.description.trim()) {
    out.push(t.category(input.category.label, input.category.description.trim()));
  }
  const p = input.project;
  out.push(t.game(p.name, p.gameType, p.platform, p.description.trim()));
  if (input.basedOn) out.push(t.basedOn(input.basedOn.name, input.basedOn.description.trim()));
  if (input.images.length) {
    out.push(
      [
        t.imagesHeading,
        ...input.images.map((img, i) => t.image(i + 1, img.name, img.description.trim())),
        t.consistency,
      ].join('\n'),
    );
  }
  if (input.notes.length) {
    out.push(
      [
        t.notesHeading,
        ...input.notes.map((n, i) => {
          const title = noteTitle(n.name, n.text);
          // At 0 characters only the title (or first words) is kept.
          const body = noteChars > 0 ? clip(n.text, noteChars) : '';
          return t.note(i + 1, body ? title : null, body || n.name);
        }),
      ].join('\n'),
    );
  }
  if (input.videos.length) {
    out.push(
      [t.videosHeading, ...input.videos.map((v) => t.video(v.name, v.description.trim()))].join(
        '\n',
      ),
    );
  }
  if (input.outputType === 'video_loop' && input.loop) out.push(t.loop);
  return out;
}

/**
 * Builds the prompt, at most `maxChars` long. When it's too long, notes are shortened step by step
 * (GENERATION_LIMITS.noteCharSteps); if it still doesn't fit, the end is cut.
 */
export function buildPrompt(input: PromptInput, maxChars: number): BuiltPrompt {
  const full = sections(input, Number.POSITIVE_INFINITY).join('\n\n');
  if (full.length <= maxChars) return { prompt: full, shortened: false };
  for (const step of GENERATION_LIMITS.noteCharSteps) {
    const prompt = sections(input, step).join('\n\n');
    if (prompt.length <= maxChars) return { prompt, shortened: true };
  }
  const last = sections(input, 0).join('\n\n');
  return { prompt: clip(last, maxChars), shortened: true };
}

/** The Prompt Builder's input for a request, with `imagesUsed` of its images attached. */
export function promptInputFromRequest(
  req: ParsedGenerateRequest,
  imagesUsed: number,
): PromptInput {
  const gameType = GAME_TYPES.find((g) => g.id === req.project.gameType)?.label ?? '';
  const platform = PLATFORM_FOCUSES.find((o) => o.id === req.project.platformFocus)?.label ?? '';
  return {
    outputType: req.outputType,
    loop: req.loop,
    message: req.message,
    category: req.category,
    project: { ...req.project, gameType, platform },
    basedOn: req.basedOn,
    notes: req.notes,
    images: req.images.slice(0, imagesUsed),
    videos: req.videos,
  };
}

import Anthropic from '@anthropic-ai/sdk';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GENERATION_ERRORS } from '@config/generation_config';
import {
  AD_TEXT_MAX,
  COPY_FALLBACK_BETA,
  COPY_KINDS,
  PROMO_FORMATS,
  PROMO_PANEL_TEXT,
  PROMO_PROMPT,
  PROMO_TYPES,
  promoTypeById,
} from '@config/promo_config';
import { DEFAULT_MODELS } from '@config/providers_config';
import { setAssetRepository, useAssetStore } from '@/features/assets/assetStore';
import { useSelectionStore } from '@/features/assets/selectionStore';
import { useGenerationStore } from '@/features/generation/generationStore';
import {
  defaultDraft,
  normalizeDraft,
  outputTypesFor,
  prepareGeneration,
  type PreparedGeneration,
} from '@/features/generation/prepareGeneration';
import { setUpRegeneration } from '@/features/generation/regenerate';
import { resolveCategories } from '@/features/projects/categories';
import { coverCrop, planAd, wrapLines, type Measure } from '@/features/promo/adLayout';
import { buildPrompt, promptInputFromRequest } from '@/lib/generation/promptBuilder';
import { findModel } from '@/lib/models';
import { createLocalAssetRepository } from '@/lib/repositories/localAssetRepository';
import type { Asset } from '@/lib/schemas/asset';
import { generateRequestSchema, type CopyRequest } from '@/lib/schemas/generation';
import { defaultProjectSettings, type Project } from '@/lib/schemas/project';
import { createAnthropicProvider, responseText } from '@/lib/server/copy/anthropicProvider';
import { AD_TEXT_JSON_SCHEMA, handleCopy, parseAdText } from '@/lib/server/copy/handlers';
import type { TextProvider, TextRequest } from '@/lib/server/copy/TextProvider';
import { ProviderError } from '@/lib/server/generation/GenerationProvider';
import type { StorageService } from '@/lib/server/storage/StorageService';

// ─── Fixtures ──────────────────────────────────────────────────────────────────
const project: Project = {
  id: 'p1',
  name: 'Neon Courier',
  description: 'A courier rides a hover-bike through a flooded city.',
  tags: [],
  coverAssetId: null,
  gameType: '2d',
  platformFocus: 'mobile_first',
  settings: defaultProjectSettings(),
  archived: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};
const KEY = (n: number) => `p1/${String(n).padStart(8, '0')}-e89b-42d3-a456-426614174000.png`;
const KLING = 'fal-ai/kling-video/v2.5-turbo/pro/image-to-video';

let n = 0;
function asset(kind: 'text' | 'image', name: string, patch: Partial<Asset> = {}): Asset {
  n += 1;
  return {
    id: `a${n}`,
    projectId: 'p1',
    name,
    description: `${name} description`,
    purpose: 'game',
    categoryId: 'character',
    promoType: null,
    tags: [],
    kind,
    text: kind === 'text' ? `${name} text` : null,
    file: kind === 'text' ? null : { key: KEY(n), mimeType: 'image/png', size: 1 },
    source: 'uploaded',
    lineage: null,
    onReferenceBoard: true,
    pinnedReferenceIds: [],
    createdAt: '',
    updatedAt: '',
    ...patch,
  };
}
const hero = asset('image', 'Courier');
const city = asset('image', 'Flooded city', { categoryId: 'setting' });
const lore = asset('text', 'Lore');
const assets = [hero, city, lore];
const categories = resolveCategories(project.settings);

const promoDraft = (patch = {}) =>
  normalizeDraft({ purpose: 'promo', message: '', ...patch }, project);
const prepare = (draft = promoDraft(), selectedIds = [hero.id, city.id], modelId?: string) =>
  prepareGeneration({
    project,
    assets,
    selectedIds,
    draft,
    model: findModel(modelId ?? DEFAULT_MODELS[draft.outputType]!),
    categories,
  });
const generateBody = (p: PreparedGeneration) =>
  p.request?.kind === 'generate' ? p.request.body : null;
const copyBody = (p: PreparedGeneration) => (p.request?.kind === 'copy' ? p.request.body : null);

// ─── Config ────────────────────────────────────────────────────────────────────
describe('promo config', () => {
  it('gives every promo type a description, outputs, and formats that exist', () => {
    const formatIds = new Set(PROMO_FORMATS.map((f) => f.id));
    for (const type of PROMO_TYPES) {
      expect(type.aiDescription.length).toBeGreaterThan(20);
      expect(type.outputs.length).toBeGreaterThan(0);
      type.formats.forEach((f) => expect(formatIds.has(f)).toBe(true));
      // Every output a promo type offers has a default model.
      type.outputs.forEach((o) => expect(DEFAULT_MODELS[o]).toBeDefined());
    }
  });

  it('offers game outputs in Game mode and the promo type’s outputs in Promotional mode', () => {
    expect(outputTypesFor({ purpose: 'game', promoTypeId: 'image_ad' }).map((t) => t.id)).toEqual([
      'image',
      'video_loop',
      'sprite_sheet',
      'rig_animation',
    ]);
    expect(
      outputTypesFor({ purpose: 'promo', promoTypeId: 'social_post' }).map((t) => t.id),
    ).toEqual(['image', 'video']);
    expect(outputTypesFor({ purpose: 'promo', promoTypeId: 'ad_copy' }).map((t) => t.id)).toEqual([
      'text',
    ]);
  });
});

// ─── The form ──────────────────────────────────────────────────────────────────
describe('Promotional mode', () => {
  it('starts from the project’s Platform Focus and fixes choices that don’t fit', () => {
    expect(defaultDraft(project).formatId).toBe('vertical');
    const web = { ...project, platformFocus: 'web_first' as const };
    expect(normalizeDraft({ purpose: 'promo' }, web).formatId).toBe('wide');
    // A video loop isn't a promo output; a store format isn't an image-ad format.
    const fixed = promoDraft({ outputType: 'video_loop', formatId: 'play_feature' });
    expect(fixed).toMatchObject({ outputType: 'image', formatId: 'vertical' });
    expect(promoDraft({ promoTypeId: 'commercial' }).outputType).toBe('video');
    expect(promoDraft({ promoTypeId: 'ad_copy' })).toMatchObject({ outputType: 'text' });
    expect(normalizeDraft({ promoTypeId: 'nope' as never }, project).promoTypeId).toBe('image_ad');
  });

  it('makes an Image ad at 9:16 from a ticked Character and Setting, with no category', () => {
    const prepared = prepare(promoDraft({ formatId: 'vertical', platformId: 'tiktok' }));
    const body = generateBody(prepared)!;
    expect(body).toMatchObject({
      outputType: 'image',
      aspectRatio: '9:16',
      category: null,
      promo: {
        type: { label: 'Image ad' },
        format: { label: 'Vertical (9:16)' },
        platform: { label: 'TikTok' },
        cta: 'Download on iOS and Android',
      },
    });
    expect(body.images.map((i) => i.name)).toEqual(['Courier', 'Flooded city']);
    const prompt = prepared.preview!.prompt;
    expect(prompt).toContain(
      'Create one promotional image (Image ad) for the video game “Neon Courier”.',
    );
    expect(prompt).toContain(PROMO_PROMPT.noText);
    expect(prompt).toContain(PROMO_PROMPT.references);
    expect(prompt).toContain('It will run on TikTok.');
    expect(prompt).toContain('A courier rides a hover-bike');
  });

  it('works from the project alone, and says when the export will crop', () => {
    const empty = prepare(promoDraft({ formatId: 'vertical' }), []);
    expect(empty.request).not.toBeNull();
    const store = prepare(promoDraft({ promoTypeId: 'store_art', formatId: 'app_store_phone' }), [
      hero.id,
    ]);
    expect(generateBody(store)?.aspectRatio).toBe('9:16');
    expect(store.hints).toContain(PROMO_PANEL_TEXT.cropHint('App Store iPhone screenshot'));
    // FLUX.1 Kontext can't make 4:5, so it makes 3:4 and the composer crops.
    const kontext = prepare(
      promoDraft({ formatId: 'portrait' }),
      [hero.id],
      'fal-ai/flux-pro/kontext',
    );
    expect(kontext.hints).toContain(PROMO_PANEL_TEXT.cropHint('Portrait (4:5)'));
    expect(prepare(promoDraft({ formatId: 'portrait' }), [hero.id]).hints).not.toContain(
      PROMO_PANEL_TEXT.cropHint('Portrait (4:5)'),
    );
  });

  it('makes a single-shot commercial from the first image, or from text, never as a loop', () => {
    const fromImage = prepare(promoDraft({ promoTypeId: 'commercial', loop: true }));
    expect(generateBody(fromImage)).toMatchObject({
      outputType: 'video',
      loop: false,
      modelId: KLING,
      durationSeconds: 5,
    });
    expect(fromImage.hints).toContain(PROMO_PANEL_TEXT.commercialStart('Courier'));
    expect(fromImage.preview!.prompt).toContain(PROMO_PROMPT.startFrame);
    const fromText = prepare(promoDraft({ promoTypeId: 'commercial' }), []);
    expect(fromText.request).not.toBeNull();
    expect(fromText.hints).toContain(PROMO_PANEL_TEXT.commercialTextOnly);
    const parsed = generateRequestSchema.parse(generateBody(fromText));
    expect(buildPrompt(promptInputFromRequest(parsed, 0), 2500).prompt).not.toContain('loop');
  });

  it('sends ad copy to Claude with the ticked notes and up to 4 images', () => {
    const prepared = prepare(
      promoDraft({ promoTypeId: 'ad_copy', copyKindId: 'social_caption', platformId: 'instagram' }),
      [lore.id, hero.id, city.id],
    );
    const body = copyBody(prepared)!;
    expect(body).toMatchObject({
      modelId: DEFAULT_MODELS.text,
      copyKindId: 'social_caption',
      notes: [{ name: 'Lore' }],
      promo: { platform: { label: 'Instagram' }, format: null },
    });
    expect(body.images).toHaveLength(2);
    expect(prepared.hints).toContain(PROMO_PANEL_TEXT.imagesForCopy(2));
    expect(prepared.preview!.prompt).toContain('Write: Social caption.');
    expect(prepared.preview!.prompt).toContain('Call to action: Download on iOS and Android.');
  });
});

// ─── Ad copy on the server ─────────────────────────────────────────────────────
function memoryFiles(keys: string[]): StorageService {
  const stream = () => new Blob([new Uint8Array([1, 2, 3])]).stream();
  return {
    async put() {
      return { size: 0 };
    },
    async get(key) {
      return keys.includes(key) ? { body: stream(), size: 3 } : null;
    },
    async size() {
      return null;
    },
    async remove() {},
    signUpload: async (key) => ({ url: `/upload/${key}`, headers: {} }),
    signDownload: async () => null,
  };
}

function fakeClaude(answer: string | Error) {
  const calls: TextRequest[] = [];
  const provider: TextProvider & { calls: TextRequest[] } = {
    calls,
    async write(request) {
      calls.push(request);
      if (answer instanceof Error) throw answer;
      return answer;
    },
  };
  return provider;
}

const copyRequest = (patch: Partial<CopyRequest> = {}): CopyRequest => ({
  projectId: 'p1',
  modelId: 'claude-opus-5-5',
  copyKindId: 'headlines',
  message: '',
  project: { name: 'Neon Courier', description: '', gameType: '2d', platformFocus: 'mobile_first' },
  promo: {
    type: { label: 'Ad copy', description: 'Marketing text.' },
    format: null,
    platform: null,
    cta: 'Download now',
  },
  notes: [],
  images: [],
  videos: [],
  ...patch,
});

describe('ad copy route', () => {
  const prepareImage = async () => ({ data: 'AAAA', mediaType: 'image/jpeg' as const });

  it('asks Claude with the prompt and the images, and returns the copy', async () => {
    const claude = fakeClaude('Headlines\nRide the storm');
    const res = await handleCopy(
      copyRequest({ images: [{ name: 'Courier', description: '', fileKey: KEY(1) }] }),
      { textProvider: () => claude, storage: memoryFiles([KEY(1)]), prepareImage },
    );
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ text: 'Headlines\nRide the storm', imagesSent: 1 });
    expect(claude.calls[0]).toMatchObject({
      modelId: 'claude-opus-5-5',
      images: [{ data: 'AAAA' }],
      jsonSchema: undefined,
    });
    expect(claude.calls[0].prompt).toContain(COPY_KINDS[0].instructions);
  });

  it('asks for JSON for the Ad Composer and trims it to the composer’s limits', async () => {
    const long = 'x'.repeat(200);
    const claude = fakeClaude(
      JSON.stringify({ headline: 'Ride the storm', subline: long, cta: 'Play' }),
    );
    const res = await handleCopy(copyRequest({ copyKindId: 'overlay' }), {
      textProvider: () => claude,
      storage: memoryFiles([]),
      prepareImage,
    });
    expect(claude.calls[0].jsonSchema).toEqual(AD_TEXT_JSON_SCHEMA);
    expect(res.body).toMatchObject({
      ad: { headline: 'Ride the storm', subline: 'x'.repeat(AD_TEXT_MAX.subline), cta: 'Play' },
    });
    expect(() => parseAdText('not json')).toThrow(ProviderError);
  });

  it('refuses bad requests, other projects’ files, and a missing key', async () => {
    const claude = fakeClaude('x');
    const deps = { textProvider: () => claude, storage: memoryFiles([]), prepareImage };
    expect((await handleCopy({}, deps)).status).toBe(400);
    expect(
      (await handleCopy(copyRequest({ modelId: 'fal-ai/nano-banana-pro' }), deps)).status,
    ).toBe(400);
    const foreign = copyRequest({
      images: [{ name: 'x', description: '', fileKey: KEY(1).replace('p1/', 'p2/') }],
    });
    expect((await handleCopy(foreign, deps)).status).toBe(400);
    const noKey = await handleCopy(copyRequest(), { ...deps, textProvider: () => null });
    expect(noKey).toEqual({
      status: 503,
      body: { error: GENERATION_ERRORS.noKey('Anthropic (Claude)', ['ANTHROPIC_API_KEY']) },
    });
    const failed = await handleCopy(copyRequest(), {
      ...deps,
      textProvider: () => fakeClaude(new ProviderError(GENERATION_ERRORS.copyRefused, 422)),
    });
    expect(failed).toEqual({ status: 422, body: { error: GENERATION_ERRORS.copyRefused } });
  });
});

describe('Claude adapter', () => {
  it('reads the text, and explains refusals, cut-offs, and empty answers', () => {
    const ok = {
      stop_reason: 'end_turn',
      content: [{ type: 'thinking' }, { type: 'text', text: ' Hi ' }],
    };
    expect(responseText(ok)).toBe('Hi');
    expect(() => responseText({ stop_reason: 'refusal', content: [] })).toThrow(
      GENERATION_ERRORS.copyRefused,
    );
    expect(() => responseText({ stop_reason: 'max_tokens', content: [] })).toThrow(
      GENERATION_ERRORS.copyCutOff,
    );
    expect(() => responseText({ stop_reason: 'end_turn', content: [] })).toThrow(
      GENERATION_ERRORS.copyEmpty,
    );
  });

  it('sends images first, effort, fallbacks for Opus, and JSON format when asked', async () => {
    const create = vi.fn(async () => ({
      stop_reason: 'end_turn',
      content: [{ type: 'text', text: 'copy' }],
    }));
    const client = { beta: { messages: { create } } } as unknown as Anthropic;
    const provider = createAnthropicProvider('k', client);
    await provider.write({
      modelId: 'claude-opus-5-5',
      system: 's',
      prompt: 'p',
      images: [{ data: 'AA', mediaType: 'image/jpeg' }],
      jsonSchema: { type: 'object' },
    });
    const sent = (create.mock.calls[0] as unknown[])[0] as Record<string, unknown>;
    expect(sent).toMatchObject({
      model: 'claude-opus-5-5',
      betas: [COPY_FALLBACK_BETA],
      fallbacks: 'default',
      output_config: { effort: 'low', format: { type: 'json_schema', schema: { type: 'object' } } },
    });
    const content = (sent.messages as { content: { type: string }[] }[])[0].content;
    expect(content.map((c) => c.type)).toEqual(['image', 'text']);
    // Haiku has no server-side fallback.
    await provider.write({ modelId: 'claude-haiku-5-5', system: 's', prompt: 'p', images: [] });
    expect((create.mock.calls[1] as unknown[])[0]).not.toHaveProperty('fallbacks');
  });
});

// ─── Thread and saving ─────────────────────────────────────────────────────────
function memoryKv() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
}

describe('promo results', () => {
  beforeEach(() => {
    setAssetRepository(createLocalAssetRepository(memoryKv));
    useAssetStore.setState({ assets: [], loaded: true });
    useGenerationStore.setState({ jobs: [], drafts: {} });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('writes ad copy in one request and saves it as a Promotional note', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({ text: 'Ride the storm.', prompt: 'the prompt', imagesSent: 0 }),
      ),
    );
    const draft = promoDraft({ promoTypeId: 'ad_copy' });
    const prepared = prepare(draft, [hero.id]);
    const job = await useGenerationStore.getState().start({
      projectId: 'p1',
      request: prepared.request!,
      draft,
      inputAssetIds: prepared.inputAssetIds,
    });
    expect(job).toMatchObject({
      status: 'succeeded',
      outputText: 'Ride the storm.',
      purpose: 'promo',
      promoTypeId: 'ad_copy',
      copyKindId: 'headlines',
      categoryId: null,
    });
    const saved = await useGenerationStore
      .getState()
      .save(job.id, { label: 'Headlines and taglines', onReferenceBoard: false });
    expect(saved).toMatchObject({
      kind: 'text',
      text: 'Ride the storm.',
      file: null,
      purpose: 'promo',
      promoType: 'ad_copy',
      name: 'New Headlines and taglines',
      lineage: { inputAssetIds: [hero.id], model: DEFAULT_MODELS.text, prompt: 'the prompt' },
    });
  });

  it('saves a promo image as Promotional, and regenerates it in Promotional mode', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init?: RequestInit) =>
        init?.method === 'POST'
          ? Response.json(
              { jobId: '123e4567-e89b-42d3-a456-426614174000', endpointId: 'e', prompt: 'p' },
              { status: 202 },
            )
          : Response.json({
              status: 'succeeded',
              file: { key: KEY(99), mimeType: 'image/png', size: 9, width: 768, height: 1344 },
            }),
      ),
    );
    const draft = promoDraft({ formatId: 'vertical' });
    const prepared = prepare(draft);
    const store = useGenerationStore.getState();
    const job = await store.start({
      projectId: 'p1',
      request: prepared.request!,
      draft,
      inputAssetIds: prepared.inputAssetIds,
    });
    await store.poll(job.id);
    const saved = await store.save(job.id, { label: 'Image ad', onReferenceBoard: false });
    expect(saved).toMatchObject({
      purpose: 'promo',
      promoType: 'image_ad',
      categoryId: null,
      name: 'New Image ad',
      lineage: { inputAssetIds: [hero.id, city.id] },
    });
    expect(useGenerationStore.getState().jobs[0]).toMatchObject({
      formatId: 'vertical',
      aspectRatio: '9:16',
    });

    useGenerationStore.setState({ drafts: {} });
    setUpRegeneration(saved!, [hero, city, saved!]);
    expect(useGenerationStore.getState().drafts.p1).toMatchObject({
      purpose: 'promo',
      promoTypeId: 'image_ad',
      outputType: 'image',
      basedOnAssetId: saved!.id,
    });
    expect(useSelectionStore.getState().selected.p1).toEqual([hero.id, city.id]);
    expect(promoTypeById(saved!.promoType)?.label).toBe('Image ad');
  });
});

// ─── Ad Composer layout ────────────────────────────────────────────────────────
describe('Ad Composer layout', () => {
  // Every character is half the font size wide.
  const measure: Measure = (text, font) =>
    text.length * (Number(/(\d+(\.\d+)?)px/.exec(font)![1]) / 2);
  const fonts = { display: 'Sora', body: 'Instrument Sans' };
  const plan = (layout: 'top' | 'bottom' | 'center' | 'split', text = {}) =>
    planAd({
      width: 1080,
      height: 1920,
      layout,
      theme: 'light',
      text: {
        headline: 'Ride the storm',
        subline: 'Deliver before the flood',
        cta: 'Play',
        ...text,
      },
      fonts,
      measure,
    });

  it('crops the image to fill the format, centered', () => {
    expect(coverCrop(1000, 1000, 1080, 1920)).toMatchObject({ sy: 0, sh: 1000 });
    const crop = coverCrop(1000, 1000, 1080, 1920);
    expect(crop.sx).toBeCloseTo((1000 - crop.sw) / 2);
    expect(crop.sw / crop.sh).toBeCloseTo(1080 / 1920);
  });

  it('wraps text within the margins', () => {
    expect(wrapLines('one two three four', '10px x', 50, measure)).toEqual([
      'one two',
      'three four',
    ]);
    expect(wrapLines('one two three fours', '10px x', 50, measure)).toEqual([
      'one two',
      'three',
      'fours',
    ]);
    expect(wrapLines('  ', '10px x', 50, measure)).toEqual([]);
  });

  it('places text at the top, the bottom, the center, or split', () => {
    const texts = (items: ReturnType<typeof plan>) =>
      items.flatMap((i) => (i.kind === 'text' ? [i] : []));
    const button = (items: ReturnType<typeof plan>) => items.find((i) => i.kind === 'button')!;
    const top = plan('top');
    const bottom = plan('bottom');
    expect(texts(top)[0].y).toBeLessThan(400);
    expect(button(bottom).kind === 'button' && button(bottom).y).toBeGreaterThan(1600);
    expect(texts(bottom)[0].y).toBeGreaterThan(1200);
    const center = plan('center');
    expect(texts(center)[0].y).toBeGreaterThan(700);
    const split = plan('split');
    expect(texts(split)[0].y).toBeLessThan(400);
    expect(button(split).kind === 'button' && button(split).y).toBeGreaterThan(1600);
    // Empty fields are left out.
    expect(plan('top', { subline: '', cta: '' }).some((i) => i.kind === 'button')).toBe(false);
    expect(texts(plan('top', { subline: '' }))).toHaveLength(1);
  });
});

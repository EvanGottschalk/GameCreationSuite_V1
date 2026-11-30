import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BUILT_IN_CATEGORIES } from '@config/asset_categories_config';
import {
  ASPECT_RATIO_IDS,
  GENERATED_NAME_MAX,
  generatedAssetName,
  GENERATION_ERRORS,
  GENERATION_PANEL_TEXT,
  OUTPUT_TYPES,
  PROMPT_TEMPLATE,
} from '@config/generation_config';
import { DEFAULT_MODELS, MODELS } from '@config/providers_config';
import { useAssetStore, setAssetRepository } from '@/features/assets/assetStore';
import { useGenerationStore } from '@/features/generation/generationStore';
import { defaultDraft, prepareGeneration } from '@/features/generation/prepareGeneration';
import { resolveCategories } from '@/features/projects/categories';
import { buildPrompt, type PromptInput } from '@/lib/generation/promptBuilder';
import { findModel, pickEndpoint } from '@/lib/models';
import { createLocalAssetRepository } from '@/lib/repositories/localAssetRepository';
import type { Asset } from '@/lib/schemas/asset';
import type { GenerateRequest } from '@/lib/schemas/generation';
import { defaultProjectSettings, type Project } from '@/lib/schemas/project';
import { falErrorMessage, falInput, falOutput } from '@/lib/server/generation/falRequest';
import type {
  GenerationProvider,
  GenerationRequest,
  ProviderJobState,
} from '@/lib/server/generation/GenerationProvider';
import { handleGenerate, handleJobStatus } from '@/lib/server/generation/handlers';
import { isAllowedOutputUrl, saveOutput } from '@/lib/server/generation/outputs';
import type { StorageService } from '@/lib/server/storage/StorageService';

const JOB = '123e4567-e89b-42d3-a456-426614174000';
const model = (id: string) => findModel(id)!;
const NANO_PRO = 'fal-ai/nano-banana-pro';
const KONTEXT = 'fal-ai/flux-pro/kontext';
const FLUX2 = 'fal-ai/flux-2-pro';
const KLING = 'fal-ai/kling-video/v2.5-turbo/pro/image-to-video';
const KLING3 = 'fal-ai/kling-video/v3/standard/image-to-video';

// ─── Fakes ─────────────────────────────────────────────────────────────────────
function memoryKv() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
}

function memoryFiles(initial: Record<string, Uint8Array> = {}): StorageService & {
  files: Map<string, Uint8Array>;
} {
  const files = new Map(Object.entries(initial));
  const stream = (bytes: Uint8Array) => new Blob([bytes as BlobPart]).stream();
  return {
    files,
    async put(key, body) {
      if (files.has(key)) throw Object.assign(new Error('exists'), { code: 'EEXIST' });
      const bytes = new Uint8Array(await new Response(body).arrayBuffer());
      files.set(key, bytes);
      return { size: bytes.byteLength };
    },
    async get(key) {
      const bytes = files.get(key);
      return bytes ? { body: stream(bytes), size: bytes.byteLength } : null;
    },
    async size(key) {
      return files.get(key)?.byteLength ?? null;
    },
    async remove(key) {
      files.delete(key);
    },
  };
}

function fakeProvider(state: ProviderJobState = { state: 'running' }) {
  const submitted: GenerationRequest[] = [];
  const provider: GenerationProvider & {
    submitted: GenerationRequest[];
    state: ProviderJobState;
    checks: number;
  } = {
    submitted,
    state,
    checks: 0,
    async submit(request) {
      submitted.push(request);
      return JOB;
    },
    async check() {
      provider.checks += 1;
      return provider.state;
    },
  };
  return provider;
}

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

const request = (overrides: Partial<GenerateRequest> = {}): GenerateRequest => ({
  projectId: 'p1',
  modelId: NANO_PRO,
  outputType: 'image',
  message: 'a sealed parcel',
  category: { label: 'Item', description: 'Something a player can hold.' },
  project: { name: 'Neon Courier', description: '', gameType: '2d', platformFocus: 'mobile_first' },
  basedOn: null,
  notes: [],
  images: [],
  videos: [],
  ...overrides,
});

const imageKey = (n: number) => `p1/${String(n).padStart(8, '0')}-e89b-42d3-a456-426614174000.png`;

// ─── Catalog ───────────────────────────────────────────────────────────────────
describe('model catalog', () => {
  it('covers every image count from each model’s minimum to its maximum', () => {
    for (const m of MODELS) {
      const min = Math.min(...m.endpoints.map((e) => e.minImages));
      const max = Math.max(...m.endpoints.map((e) => e.maxImages));
      for (let n = min; n <= max; n++)
        expect(pickEndpoint(m, n), `${m.id} with ${n}`).not.toBeNull();
      for (const e of m.endpoints) {
        expect(e.minImages).toBeLessThanOrEqual(e.maxImages);
        if (e.maxImages > 0) expect(e.imageField, e.id).toBeDefined();
      }
    }
  });

  it('only offers models for available output types, with a default for each', () => {
    for (const type of OUTPUT_TYPES.filter((t) => t.available)) {
      expect(model(DEFAULT_MODELS[type.id]!).outputTypes).toContain(type.id);
    }
    for (const m of MODELS) {
      for (const id of Object.keys(m.aspect?.values ?? {})) {
        expect(ASPECT_RATIO_IDS).toContain(id);
      }
      if (m.outputTypes.includes('video_loop'))
        expect(m.video?.durations.length).toBeGreaterThan(0);
    }
  });

  it('picks the endpoint by how many images are ticked, capped at the model’s maximum', () => {
    const k = model(KONTEXT);
    expect(pickEndpoint(k, 0)?.endpoint.id).toBe('fal-ai/flux-pro/kontext/text-to-image');
    expect(pickEndpoint(k, 1)?.endpoint.id).toBe('fal-ai/flux-pro/kontext');
    expect(pickEndpoint(k, 3)?.endpoint.id).toBe('fal-ai/flux-pro/kontext/multi');
    expect(pickEndpoint(k, 6)).toMatchObject({ imagesUsed: 4 });
    expect(pickEndpoint(model(KLING), 0)).toBeNull();
    expect(pickEndpoint(model(KLING), 3)).toMatchObject({ imagesUsed: 1 });
  });
});

// ─── fal.ai request and result ─────────────────────────────────────────────────
describe('fal.ai input', () => {
  const base = { prompt: 'p', aspectRatio: 'auto' as const, loop: false };

  it('sends several images as a list and one image as a single URL', () => {
    const nano = model(NANO_PRO);
    expect(
      falInput({ ...base, model: nano, endpoint: nano.endpoints[1], aspectRatio: '9:16' }, [
        'a',
        'b',
      ]),
    ).toEqual({
      num_images: 1,
      output_format: 'png',
      prompt: 'p',
      image_urls: ['a', 'b'],
      aspect_ratio: '9:16',
    });
    const k = model(KONTEXT);
    expect(falInput({ ...base, model: k, endpoint: k.endpoints[1] }, ['a'])).toMatchObject({
      image_url: 'a',
    });
  });

  it('maps shapes to the model’s own field and leaves "Model default" out', () => {
    const f = model(FLUX2);
    expect(
      falInput({ ...base, model: f, endpoint: f.endpoints[0], aspectRatio: '16:9' }, []),
    ).toMatchObject({
      image_size: 'landscape_16_9',
    });
    expect(falInput({ ...base, model: f, endpoint: f.endpoints[0] }, [])).not.toHaveProperty(
      'image_size',
    );
  });

  it('makes video loops end on their first frame, with a supported length', () => {
    const kling = model(KLING);
    expect(
      falInput(
        { ...base, model: kling, endpoint: kling.endpoints[0], loop: true, durationSeconds: 10 },
        ['start'],
      ),
    ).toEqual({ prompt: 'p', image_url: 'start', tail_image_url: 'start', duration: '10' });
    const k3 = model(KLING3);
    expect(
      falInput({ ...base, model: k3, endpoint: k3.endpoints[0], loop: true, durationSeconds: 7 }, [
        's',
      ]),
    ).toEqual({
      generate_audio: false,
      prompt: 'p',
      start_image_url: 's',
      end_image_url: 's',
      duration: '5',
    });
    expect(
      falInput({ ...base, model: kling, endpoint: kling.endpoints[0] }, ['s']),
    ).not.toHaveProperty('tail_image_url');
  });

  it('reads the first file of a result, or why there isn’t one', () => {
    expect(
      falOutput({
        images: [
          {
            url: 'https://v3.fal.media/a.png',
            width: 1024,
            height: 768,
            content_type: 'image/png',
          },
        ],
      }),
    ).toEqual({
      url: 'https://v3.fal.media/a.png',
      mimeType: 'image/png',
      width: 1024,
      height: 768,
    });
    expect(falOutput({ video: { url: 'https://v3.fal.media/v.mp4' } })).toMatchObject({
      url: 'https://v3.fal.media/v.mp4',
    });
    expect(falOutput({ images: [{ url: 'x' }], has_nsfw_concepts: [true] })).toEqual({
      error: GENERATION_ERRORS.blocked,
    });
    expect(falOutput({})).toEqual({ error: GENERATION_ERRORS.noOutput });
  });

  it('passes on fal’s own reason, and explains errors without one', () => {
    const locked = { status: 403, body: { detail: 'User is locked. Reason: Exhausted balance.' } };
    expect(falErrorMessage(locked).message).toBe(
      GENERATION_ERRORS.providerSaid(locked.body.detail),
    );
    expect(falErrorMessage({ status: 401, body: {} }).message).toBe(GENERATION_ERRORS.rejectedKey);
    expect(
      falErrorMessage({ status: 422, body: { detail: [{ msg: 'bad size' }, { msg: 'bad url' }] } })
        .message,
    ).toBe(GENERATION_ERRORS.providerSaid('bad size; bad url'));
    expect(falErrorMessage({ status: 500, body: {} }).message).toBe(
      GENERATION_ERRORS.providerFailed(500),
    );
    expect(falErrorMessage(new TypeError('fetch failed')).message).toBe(
      GENERATION_ERRORS.unreachable,
    );
  });
});

// ─── Prompt Builder ────────────────────────────────────────────────────────────
describe('Prompt Builder', () => {
  const input = (overrides: Partial<PromptInput> = {}): PromptInput => ({
    outputType: 'image',
    loop: true,
    message: 'a sealed parcel',
    category: { label: 'Item', description: 'Something a player can hold.' },
    project: {
      name: 'Neon Courier',
      description: 'Rain and neon.',
      gameType: '2D',
      platform: 'Mobile first',
    },
    basedOn: null,
    notes: [
      { name: 'Tone', text: 'Hopeful and scrappy.' },
      { name: 'Couriers carry sealed', text: 'Couriers carry sealed parcels.' },
    ],
    images: [
      { name: 'Courier', description: 'Yellow jacket.' },
      { name: 'Bike', description: '' },
    ],
    videos: [{ name: 'Ride', description: 'A loop of riding.' }],
    ...overrides,
  });

  it('includes the task, request, category description, game, references, and consistency', () => {
    const { prompt, shortened } = buildPrompt(input(), 10_000);
    expect(shortened).toBe(false);
    expect(prompt).toContain(PROMPT_TEMPLATE.task.image!('Item'));
    expect(prompt).toContain(PROMPT_TEMPLATE.request('a sealed parcel'));
    expect(prompt).toContain(PROMPT_TEMPLATE.category('Item', 'Something a player can hold.'));
    expect(prompt).toContain('“Neon Courier”, a 2D game, mobile first. Rain and neon.');
    expect(prompt).toContain('1. “Courier”: Yellow jacket.\n2. “Bike”');
    expect(prompt).toContain(PROMPT_TEMPLATE.consistency);
    expect(prompt).toContain('1. Tone: Hopeful and scrappy.');
    // A note named after its own first words isn't titled twice.
    expect(prompt).toContain('2. Couriers carry sealed parcels.');
    expect(prompt).toContain(PROMPT_TEMPLATE.video('Ride', 'A loop of riding.'));
    expect(prompt).not.toContain(PROMPT_TEMPLATE.loop);
  });

  it('leaves out empty sections and asks video loops to loop', () => {
    const { prompt } = buildPrompt(
      input({
        outputType: 'video_loop',
        message: '',
        category: null,
        notes: [],
        images: [],
        videos: [],
      }),
      10_000,
    );
    expect(prompt).not.toContain(PROMPT_TEMPLATE.consistency);
    expect(prompt).not.toContain(PROMPT_TEMPLATE.notesHeading);
    expect(prompt).not.toContain('Request:');
    expect(prompt).toContain(PROMPT_TEMPLATE.loop);
  });

  it('keeps an asset’s own description when making a new version of it', () => {
    const { prompt } = buildPrompt(
      input({ basedOn: { name: 'Parcel', description: 'Brass lock.' } }),
      10_000,
    );
    expect(prompt).toContain(PROMPT_TEMPLATE.basedOn('Parcel', 'Brass lock.'));
  });

  it('shortens notes first, then cuts the end, to fit the model', () => {
    const long = input({ notes: [{ name: 'Lore', text: 'word '.repeat(800) }] });
    const full = buildPrompt(long, 100_000).prompt.length;
    const { prompt, shortened } = buildPrompt(long, 1200);
    expect(shortened).toBe(true);
    expect(prompt.length).toBeLessThanOrEqual(1200);
    expect(prompt.length).toBeLessThan(full);
    expect(prompt).toContain(PROMPT_TEMPLATE.category('Item', 'Something a player can hold.'));
    expect(buildPrompt(long, 80).prompt.length).toBeLessThanOrEqual(80);
  });
});

// ─── Outputs ───────────────────────────────────────────────────────────────────
describe('saving provider files', () => {
  const png = new Uint8Array([137, 80, 78, 71]);
  const fetchOk = (type = 'image/png', length?: number) =>
    vi.fn(
      async () =>
        new Response(png, {
          headers: {
            'content-type': type,
            ...(length ? { 'content-length': String(length) } : {}),
          },
        }),
    ) as unknown as typeof fetch;
  const target = { projectId: 'p1', jobId: JOB, kind: 'image' as const };

  it('only downloads https files from the provider’s hosts', () => {
    expect(isAllowedOutputUrl('https://v3.fal.media/files/a.png')).toBe(true);
    expect(isAllowedOutputUrl('https://fal.media/a.png')).toBe(true);
    expect(isAllowedOutputUrl('http://v3.fal.media/a.png')).toBe(false);
    expect(isAllowedOutputUrl('https://evilfal.media/a.png')).toBe(false);
    expect(isAllowedOutputUrl('https://169.254.169.254/latest')).toBe(false);
    expect(isAllowedOutputUrl('not a url')).toBe(false);
  });

  it('stores the file under the job’s id', async () => {
    const storage = memoryFiles();
    const file = await saveOutput(
      { url: 'https://v3.fal.media/a.png', width: 10, height: 20 },
      target,
      storage,
      fetchOk(),
    );
    expect(file).toEqual({
      key: `p1/${JOB}.png`,
      mimeType: 'image/png',
      size: 4,
      width: 10,
      height: 20,
    });
    expect(storage.files.has(`p1/${JOB}.png`)).toBe(true);
    // A second save of the same job reuses the stored file.
    await expect(
      saveOutput({ url: 'https://v3.fal.media/a.png' }, target, storage, fetchOk()),
    ).resolves.toMatchObject({
      key: `p1/${JOB}.png`,
    });
  });

  it('refuses other hosts, unsupported types, and files over the limit', async () => {
    const storage = memoryFiles();
    const fetchFile = fetchOk();
    await expect(
      saveOutput({ url: 'https://example.com/a.png' }, target, storage, fetchFile),
    ).rejects.toThrow(GENERATION_ERRORS.badOutput);
    expect(fetchFile).not.toHaveBeenCalled();
    await expect(
      saveOutput({ url: 'https://v3.fal.media/a.svg' }, target, storage, fetchOk('image/svg+xml')),
    ).rejects.toThrow(GENERATION_ERRORS.badOutput);
    await expect(
      saveOutput(
        { url: 'https://v3.fal.media/a.png' },
        target,
        storage,
        fetchOk('image/png', 999 * 1024 * 1024),
      ),
    ).rejects.toThrow(GENERATION_ERRORS.badOutput);
    expect(storage.files.size).toBe(0);
  });
});

// ─── Route handlers ────────────────────────────────────────────────────────────
describe('POST /api/generate', () => {
  const files = () =>
    memoryFiles(Object.fromEntries([1, 2, 3, 4].map((n) => [imageKey(n), new Uint8Array([n])])));

  it('builds the prompt, attaches the ticked images in order, and queues the job', async () => {
    const provider = fakeProvider();
    const notes = [1, 2, 3].map((n) => ({ name: `Note ${n}`, text: `Text ${n}` }));
    const images = [1, 2, 3].map((n) => ({
      name: `Image ${n}`,
      description: '',
      fileKey: imageKey(n),
    }));
    const res = await handleGenerate(request({ notes, images }), { provider, storage: files() });
    expect(res.status).toBe(202);
    expect(res.body).toMatchObject({
      jobId: JOB,
      endpointId: 'fal-ai/nano-banana-pro/edit',
      imagesSent: 3,
    });
    const sent = provider.submitted[0];
    expect(sent.images).toHaveLength(3);
    expect(new Uint8Array(await sent.images[1].arrayBuffer())).toEqual(new Uint8Array([2]));
    expect(sent.images[0].type).toBe('image/png');
    expect(sent.prompt).toContain('3. “Image 3”');
    expect(sent.prompt).toContain('3. Note 3: Text 3');
  });

  it('refuses bad requests before calling the provider', async () => {
    const provider = fakeProvider();
    const storage = files();
    const cases: [unknown, string][] = [
      [{ nonsense: true }, GENERATION_ERRORS.badRequest],
      [request({ modelId: 'gone/model' }), GENERATION_ERRORS.unknownModel],
      [request({ modelId: KLING }), GENERATION_ERRORS.unknownModel],
      [request({ outputType: 'sprite_sheet' }), GENERATION_ERRORS.unavailableType],
      [request({ outputType: 'video_loop', modelId: KLING }), GENERATION_ERRORS.needsImage],
      // Another project's file, or a key that isn't an image.
      [
        request({
          images: [{ name: 'x', description: '', fileKey: imageKey(1).replace('p1/', 'p2/') }],
        }),
        GENERATION_ERRORS.badRequest,
      ],
      [
        request({
          images: [{ name: 'x', description: '', fileKey: imageKey(1).replace('.png', '.mp4') }],
        }),
        GENERATION_ERRORS.badRequest,
      ],
      [
        request({ images: [{ name: 'Lost', description: '', fileKey: imageKey(9) }] }),
        GENERATION_ERRORS.missingFile('Lost'),
      ],
    ];
    for (const [body, error] of cases) {
      const res = await handleGenerate(body, { provider, storage });
      expect(res.status, error).toBe(400);
      expect(res.body).toEqual({ error });
    }
    expect(provider.submitted).toHaveLength(0);
    expect(await handleGenerate(request(), { provider: null, storage })).toEqual({
      status: 503,
      body: { error: GENERATION_ERRORS.noKey },
    });
  });
});

describe('GET /api/generate/<jobId>', () => {
  const query = {
    jobId: JOB,
    modelId: NANO_PRO,
    endpointId: 'fal-ai/nano-banana-pro/edit',
    projectId: 'p1',
    outputType: 'image',
  };
  const png = () =>
    vi.fn(
      async () =>
        new Response(new Uint8Array([1, 2]), { headers: { 'content-type': 'image/png' } }),
    ) as unknown as typeof fetch;

  it('reports progress, then stores the result once', async () => {
    const provider = fakeProvider({ state: 'queued', position: 2 });
    const storage = memoryFiles();
    expect((await handleJobStatus(query, { provider, storage })).body).toEqual({
      status: 'queued',
      position: 2,
    });
    provider.state = { state: 'running' };
    expect((await handleJobStatus(query, { provider, storage })).body).toEqual({
      status: 'running',
    });
    provider.state = {
      state: 'succeeded',
      output: { url: 'https://v3.fal.media/x.png', width: 8, height: 8 },
    };
    const done = await handleJobStatus(query, { provider, storage, fetchFile: png() });
    expect(done.body).toMatchObject({
      status: 'succeeded',
      file: { key: `p1/${JOB}.png`, width: 8 },
    });
    const checks = provider.checks;
    // Checking again finds the stored copy without asking the provider.
    expect((await handleJobStatus(query, { provider, storage })).body).toMatchObject({
      status: 'succeeded',
    });
    expect(provider.checks).toBe(checks);
  });

  it('reports failures, and refuses unknown jobs, models, and endpoints', async () => {
    const provider = fakeProvider({ state: 'failed', error: 'nope' });
    const storage = memoryFiles();
    expect((await handleJobStatus(query, { provider, storage })).body).toEqual({
      status: 'failed',
      error: 'nope',
    });
    for (const bad of [
      { jobId: '../etc' },
      { endpointId: 'fal-ai/other' },
      { modelId: KONTEXT },
      { projectId: '../p' },
      { outputType: 'sprite_sheet' },
    ]) {
      expect((await handleJobStatus({ ...query, ...bad }, { provider, storage })).status).toBe(400);
    }
  });
});

// ─── Panel logic and the store ─────────────────────────────────────────────────
describe('preparing a generation', () => {
  const categories = resolveCategories(project.settings);
  let n = 0;
  const make = (kind: 'text' | 'image' | 'video', name: string): Asset => {
    n += 1;
    return {
      id: `a${n}`,
      projectId: 'p1',
      name,
      description: '',
      purpose: 'game',
      categoryId: null,
      promoType: null,
      tags: [],
      kind,
      text: kind === 'text' ? `${name} text` : null,
      file:
        kind === 'text'
          ? null
          : { key: imageKey(n), mimeType: kind === 'image' ? 'image/png' : 'video/mp4', size: 1 },
      source: 'uploaded',
      lineage: null,
      onReferenceBoard: true,
      pinnedReferenceIds: [],
      createdAt: '',
      updatedAt: '',
    };
  };
  const notes = Array.from({ length: 10 }, (_, i) => make('text', `Note ${i + 1}`));
  const images = Array.from({ length: 10 }, (_, i) => make('image', `Image ${i + 1}`));
  const video = make('video', 'Ride');
  const assets = [...notes, ...images, video];
  const ctx = (selectedIds: string[], modelId = NANO_PRO, patch = {}) => ({
    project,
    assets,
    selectedIds,
    draft: { ...defaultDraft(project), categoryId: 'item', message: 'a parcel', ...patch },
    model: findModel(modelId),
    categories,
  });

  it('sends exactly the ticked references, in tick order (3 of 10 notes, 3 of 10 images)', () => {
    const ticked = [notes[2], images[0], notes[5], images[7], notes[9], images[4]].map((a) => a.id);
    const prepared = prepareGeneration(ctx(ticked));
    expect(prepared.problem).toBeNull();
    expect(prepared.body?.notes.map((x) => x.name)).toEqual(['Note 3', 'Note 6', 'Note 10']);
    expect(prepared.body?.images.map((x) => x.name)).toEqual(['Image 1', 'Image 8', 'Image 5']);
    expect(prepared.body?.category?.label).toBe(
      BUILT_IN_CATEGORIES.find((c) => c.id === 'item')!.label,
    );
    expect(prepared.inputAssetIds).toHaveLength(6);
    expect(prepared.preview?.prompt).toContain('“Image 8”');
  });

  it('explains what will happen, and why Generate can’t run', () => {
    const capped = prepareGeneration(
      ctx(
        images.slice(0, 6).map((a) => a.id),
        KONTEXT,
      ),
    );
    expect(capped.body?.images).toHaveLength(4);
    expect(capped.hints).toContain(
      GENERATION_PANEL_TEXT.imagesCapped('FLUX.1 Kontext [pro]', 4, 6),
    );
    expect(prepareGeneration(ctx([], NANO_PRO, { message: '' }))).toMatchObject({
      body: null,
      problem: GENERATION_PANEL_TEXT.needsInput,
    });
    expect(
      prepareGeneration(ctx([notes[0].id], KLING, { outputType: 'video_loop' })),
    ).toMatchObject({
      body: null,
      problem: GENERATION_PANEL_TEXT.needsImage,
    });
    const withVideo = prepareGeneration(
      ctx([video.id, images[1].id, images[2].id], KLING, { outputType: 'video_loop' }),
    );
    expect(withVideo.hints).toEqual([
      GENERATION_PANEL_TEXT.startFrame('Image 2', 1),
      GENERATION_PANEL_TEXT.videosDescribed,
    ]);
    expect(withVideo.body?.images.map((i) => i.name)).toEqual(['Image 2']);
    expect(withVideo.body?.durationSeconds).toBe(5);
  });

  it('names saved results after their instructions', () => {
    expect(generatedAssetName('  a sealed   parcel ', 'Item')).toBe('A sealed parcel');
    expect(generatedAssetName('', 'Item')).toBe('New Item');
    expect(generatedAssetName('', null)).toBe('New asset');
    const long = generatedAssetName('word '.repeat(40), null);
    expect(long.length).toBeLessThanOrEqual(GENERATED_NAME_MAX);
    expect(long.endsWith('word')).toBe(true);
  });
});

describe('generation store', () => {
  beforeEach(() => {
    setAssetRepository(createLocalAssetRepository(memoryKv));
    useAssetStore.setState({ assets: [], loaded: true });
    useGenerationStore.setState({ jobs: [], drafts: {} });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('runs a job and saves the result with its 6 inputs as lineage', async () => {
    const calls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push(`${init?.method ?? 'GET'} ${url.split('?')[0]}`);
        if (init?.method === 'POST') {
          return Response.json(
            {
              jobId: JOB,
              endpointId: 'fal-ai/nano-banana-pro/edit',
              prompt: 'the prompt',
              promptShortened: false,
              imagesSent: 3,
            },
            { status: 202 },
          );
        }
        if (init?.method === 'DELETE') return new Response(null, { status: 204 });
        return Response.json({
          status: 'succeeded',
          file: { key: `p1/${JOB}.png`, mimeType: 'image/png', size: 9, width: 64, height: 64 },
        });
      }),
    );
    const inputs = ['n1', 'n2', 'n3', 'i1', 'i2', 'i3'];
    const store = useGenerationStore.getState();
    const job = await store.start({
      projectId: 'p1',
      body: request(),
      draft: { ...defaultDraft(project), categoryId: 'item' },
      inputAssetIds: inputs,
    });
    expect(job).toMatchObject({ status: 'queued', providerJobId: JOB, prompt: 'the prompt' });

    await store.poll(job.id);
    expect(useGenerationStore.getState().jobs[0]).toMatchObject({
      status: 'succeeded',
      output: { key: `p1/${JOB}.png` },
    });

    const asset = await store.save(job.id, { categoryLabel: 'Item', onReferenceBoard: false });
    expect(asset).toMatchObject({
      source: 'generated',
      kind: 'image',
      categoryId: 'item',
      name: 'A sealed parcel',
      file: { width: 64 },
      lineage: {
        inputAssetIds: inputs,
        model: NANO_PRO,
        endpoint: 'fal-ai/nano-banana-pro/edit',
        jobId: JOB,
        prompt: 'the prompt',
      },
    });
    // Saving twice doesn't make a second asset.
    expect((await store.save(job.id, { categoryLabel: 'Item', onReferenceBoard: false }))?.id).toBe(
      asset!.id,
    );
    expect(useAssetStore.getState().assets).toHaveLength(1);

    // Removing a saved entry keeps its file; discarding an unsaved one deletes it.
    await store.discard(job.id);
    expect(calls.filter((c) => c.startsWith('DELETE'))).toHaveLength(0);
    const second = await store.start({
      projectId: 'p1',
      body: request(),
      draft: defaultDraft(project),
      inputAssetIds: [],
    });
    await store.poll(second.id);
    await store.discard(second.id);
    expect(calls.filter((c) => c.startsWith('DELETE'))).toEqual([
      `DELETE /api/files/p1/${JOB}.png`,
    ]);
  });

  it('keeps the error when a job can’t be sent', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ error: GENERATION_ERRORS.noKey }, { status: 503 })),
    );
    const job = await useGenerationStore.getState().start({
      projectId: 'p1',
      body: request(),
      draft: defaultDraft(project),
      inputAssetIds: [],
    });
    expect(job).toMatchObject({ status: 'failed', error: GENERATION_ERRORS.noKey });
  });
});

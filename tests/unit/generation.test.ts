import sharp from 'sharp';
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
import { DEFAULT_MODELS, MODELS, type ModelInfo } from '@config/providers_config';
import { useAssetStore, setAssetRepository } from '@/features/assets/assetStore';
import { useGenerationStore } from '@/features/generation/generationStore';
import {
  defaultDraft,
  prepareGeneration,
  type PreparedGeneration,
} from '@/features/generation/prepareGeneration';
import { resolveCategories } from '@/features/projects/categories';
import { buildPrompt, type PromptInput } from '@/lib/generation/promptBuilder';
import { endpointsFor, findModel, makesExactly, pickEndpoint } from '@/lib/models';
import { createLocalAssetRepository } from '@/lib/repositories/localAssetRepository';
import type { Asset } from '@/lib/schemas/asset';
import type { GenerateRequest } from '@/lib/schemas/generation';
import { defaultProjectSettings, type Project } from '@/lib/schemas/project';
import { getGenerationProvider } from '@/lib/server/generation';
import { createCloudflareProvider } from '@/lib/server/generation/cloudflareProvider';
import {
  cloudflareBody,
  cloudflareErrorMessage,
  parseCloudflareResult,
  sniffImageType,
} from '@/lib/server/generation/cloudflareRequest';
import { falErrorMessage, falInput, falOutput } from '@/lib/server/generation/falRequest';
import { imageSize } from '@/lib/server/generation/images';
import { providerKeyStatus } from '@/lib/server/providerStatus';
import type {
  GeneratedFile,
  GenerationProvider,
  GenerationRequest,
  ProviderJobState,
} from '@/lib/server/generation/GenerationProvider';
import { handleGenerate, handleJobStatus } from '@/lib/server/generation/handlers';
import { isAllowedOutputUrl, saveOutput } from '@/lib/server/generation/outputs';
import type { StorageService } from '@/lib/server/storage/StorageService';
import { commitPendingChanges } from '@/lib/undo';
import { useToastStore } from '@/stores/toastStore';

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
    signUpload: async (key) => ({ url: `/upload/${key}`, headers: {} }),
    signDownload: async () => null,
  };
}

function fakeProvider(state: ProviderJobState = { state: 'running' }, file?: GeneratedFile) {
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
      return { jobId: JOB, file };
    },
    async check() {
      provider.checks += 1;
      return provider.state;
    },
  };
  return provider;
}

/** Handler deps where every provider is `provider` (null: no keys set). */
const deps = (
  provider: GenerationProvider | null,
  storage: StorageService,
  fetchFile?: typeof fetch,
) => ({ providerFor: () => provider, storage, fetchFile });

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
      for (const type of m.outputTypes) {
        const endpoints = endpointsFor(m, type);
        const min = Math.min(...endpoints.map((e) => e.minImages));
        const max = Math.max(...endpoints.map((e) => e.maxImages));
        for (let n = min; n <= max; n++)
          expect(pickEndpoint(m, n, type), `${m.id} ${type} with ${n}`).not.toBeNull();
      }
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
    const i2v = (m: ModelInfo) => m.endpoints.find((e) => !e.for)!;
    expect(
      falInput({ ...base, model: kling, endpoint: i2v(kling), loop: true, durationSeconds: 10 }, [
        'start',
      ]),
    ).toEqual({ prompt: 'p', image_url: 'start', tail_image_url: 'start', duration: '10' });
    const k3 = model(KLING3);
    expect(
      falInput({ ...base, model: k3, endpoint: i2v(k3), loop: true, durationSeconds: 7 }, ['s']),
    ).toEqual({
      generate_audio: false,
      prompt: 'p',
      start_image_url: 's',
      end_image_url: 's',
      duration: '5',
    });
    expect(falInput({ ...base, model: kling, endpoint: i2v(kling) }, ['s'])).not.toHaveProperty(
      'tail_image_url',
    );
  });

  it('makes commercials from text in the chosen shape, never as loops', () => {
    const kling = model(KLING);
    const picked = pickEndpoint(kling, 0, 'video')!;
    expect(picked.endpoint.id).toBe('fal-ai/kling-video/v2.5-turbo/pro/text-to-video');
    expect(pickEndpoint(kling, 0, 'video_loop')).toBeNull();
    expect(pickEndpoint(kling, 2, 'video')?.endpoint.id).toBe(KLING);
    expect(
      falInput({ ...base, model: kling, endpoint: picked.endpoint, aspectRatio: '4:5' }, []),
    ).toEqual({ prompt: 'p', aspect_ratio: '1:1', duration: '5' });
  });

  it('sends 4:5 as each model can take it', () => {
    const at45 = (id: string) => {
      const m = model(id);
      return falInput({ ...base, model: m, endpoint: m.endpoints[0], aspectRatio: '4:5' }, []);
    };
    expect(at45(NANO_PRO)).toMatchObject({ aspect_ratio: '4:5' });
    expect(at45(KONTEXT)).toMatchObject({ aspect_ratio: '3:4' });
    expect(at45(FLUX2)).toMatchObject({ image_size: { width: 1024, height: 1280 } });
    expect(makesExactly(model(KONTEXT), model(KONTEXT).endpoints[0], '4:5')).toBe(false);
    expect(makesExactly(model(NANO_PRO), model(NANO_PRO).endpoints[0], '4:5')).toBe(true);
    const klein = model('@cf/black-forest-labs/flux-2-klein-4b');
    expect(makesExactly(klein, klein.endpoints[0], '4:5')).toBe(true);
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
      GENERATION_ERRORS.providerSaid('fal.ai', locked.body.detail),
    );
    expect(falErrorMessage({ status: 401, body: {} }).message).toBe(
      GENERATION_ERRORS.rejectedKey('fal.ai', ['FAL_KEY']),
    );
    expect(
      falErrorMessage({ status: 422, body: { detail: [{ msg: 'bad size' }, { msg: 'bad url' }] } })
        .message,
    ).toBe(GENERATION_ERRORS.providerSaid('fal.ai', 'bad size; bad url'));
    expect(falErrorMessage({ status: 500, body: {} }).message).toBe(
      GENERATION_ERRORS.providerFailed('fal.ai', 500),
    );
    expect(falErrorMessage(new TypeError('fetch failed')).message).toBe(
      GENERATION_ERRORS.unreachable('fal.ai'),
    );
  });
});

// ─── Cloudflare Workers AI ─────────────────────────────────────────────────────
describe('Cloudflare Workers AI', () => {
  const CF = 'Cloudflare Workers AI';
  const KLEIN = '@cf/black-forest-labs/flux-2-klein-4b';
  const SCHNELL = '@cf/black-forest-labs/flux-1-schnell';
  const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const JPEG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2]);
  const json = (body: unknown) => new TextEncoder().encode(JSON.stringify(body));
  const ref = (n: number) => ({ data: new Uint8Array([n]), mimeType: 'image/png' });

  it('sends FLUX.2 as multipart form data with numbered reference images and a size', async () => {
    const klein = model(KLEIN);
    const body = cloudflareBody(
      { model: klein, endpoint: klein.endpoints[0], prompt: 'p', aspectRatio: '16:9' },
      [ref(1), ref(2), ref(3), ref(4), ref(5)],
    );
    expect(body.kind).toBe('multipart');
    const form = (body as { form: FormData }).form;
    expect(form.get('prompt')).toBe('p');
    expect(form.get('width')).toBe('1344');
    expect(form.get('height')).toBe('768');
    // Only the first 4 images go (the model's limit), in order.
    expect(form.has('input_image_3')).toBe(true);
    expect(form.has('input_image_4')).toBe(false);
    const second = form.get('input_image_1') as Blob;
    expect(new Uint8Array(await second.arrayBuffer())).toEqual(new Uint8Array([2]));
    // "Model default" sends no size, and text-only requests are still multipart.
    const plain = cloudflareBody(
      { model: klein, endpoint: klein.endpoints[0], prompt: 'p', aspectRatio: 'auto' },
      [],
    ) as { form: FormData };
    expect(plain.form.has('width')).toBe(false);
  });

  it('sends FLUX.1 [schnell] as JSON with its fixed steps', () => {
    const schnell = model(SCHNELL);
    expect(
      cloudflareBody(
        { model: schnell, endpoint: schnell.endpoints[0], prompt: 'p', aspectRatio: '1:1' },
        [],
      ),
    ).toEqual({ kind: 'json', json: { steps: 4, prompt: 'p' } });
  });

  it('reads base64 images from JSON answers and raw image answers', () => {
    const b64 = Buffer.from(JPEG_BYTES).toString('base64');
    expect(
      parseCloudflareResult('application/json', json({ success: true, result: { image: b64 } })),
    ).toEqual({ data: JPEG_BYTES, mimeType: 'image/jpeg' });
    expect(parseCloudflareResult('image/png', PNG_BYTES)).toEqual({
      data: PNG_BYTES,
      mimeType: 'image/png',
    });
    expect(sniffImageType(new Uint8Array([1, 2, 3]))).toBeNull();
    expect(parseCloudflareResult('application/json', json({ result: {} }))).toEqual({
      error: GENERATION_ERRORS.noOutput,
    });
    expect(
      parseCloudflareResult(
        'application/json',
        json({ success: false, errors: [{ message: 'Capacity temporarily exceeded' }] }),
      ),
    ).toEqual({ error: GENERATION_ERRORS.providerSaid(CF, 'Capacity temporarily exceeded') });
  });

  it('passes on Cloudflare’s own reason, and explains errors without one', () => {
    const used = 'you have used up your daily free allocation of 10,000 neurons';
    expect(cloudflareErrorMessage(429, json({ errors: [{ message: used }] }))).toBe(
      GENERATION_ERRORS.providerSaid(CF, used),
    );
    expect(cloudflareErrorMessage(401, new Uint8Array())).toBe(
      GENERATION_ERRORS.rejectedKey(CF, ['CLOUDFLARE_ACCOUNT_ID', 'CLOUDFLARE_API_TOKEN']),
    );
    expect(cloudflareErrorMessage(500, json({}))).toBe(GENERATION_ERRORS.providerFailed(CF, 500));
  });

  it('calls the run endpoint with the token and returns the image', async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const b64 = Buffer.from(PNG_BYTES).toString('base64');
    const fetchImpl = vi.fn(async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return Response.json({ success: true, result: { image: b64 } });
    }) as unknown as typeof fetch;
    const schnell = model(SCHNELL);
    const provider = createCloudflareProvider('acct', 'secret', fetchImpl);
    const result = await provider.submit({
      model: schnell,
      endpoint: schnell.endpoints[0],
      prompt: 'a key',
      images: [],
      aspectRatio: 'auto',
      loop: false,
    });
    expect(calls[0].url).toBe(
      'https://api.cloudflare.com/client/v4/accounts/acct/ai/run/@cf/black-forest-labs/flux-1-schnell',
    );
    expect((calls[0].init.headers as Record<string, string>).Authorization).toBe('Bearer secret');
    expect(JSON.parse(calls[0].init.body as string)).toEqual({ steps: 4, prompt: 'a key' });
    expect(result.jobId).toMatch(/^[0-9a-f-]{36}$/);
    expect(result.file).toMatchObject({ data: PNG_BYTES, mimeType: 'image/png' });
  });

  it('shrinks reference images to 512 px before sending them', async () => {
    const big = await sharp({
      create: { width: 1200, height: 800, channels: 3, background: { r: 200, g: 40, b: 90 } },
    })
      .jpeg()
      .toBuffer();
    let sent: FormData | undefined;
    const b64 = Buffer.from(PNG_BYTES).toString('base64');
    const fetchImpl = vi.fn(async (_url: string, init: RequestInit) => {
      sent = init.body as FormData;
      return Response.json({ success: true, result: { image: b64 } });
    }) as unknown as typeof fetch;
    const klein = model(KLEIN);
    await createCloudflareProvider('acct', 'secret', fetchImpl).submit({
      model: klein,
      endpoint: klein.endpoints[0],
      prompt: 'p',
      images: [new Blob([new Uint8Array(big)], { type: 'image/jpeg' })],
      aspectRatio: 'auto',
      loop: false,
    });
    const image = sent!.get('input_image_0') as Blob;
    expect(image.type).toBe('image/png');
    expect(await imageSize(new Uint8Array(await image.arrayBuffer()))).toEqual({
      width: 512,
      height: 341,
    });
  });

  it('turns Cloudflare errors into safe messages', async () => {
    const fetchImpl = vi.fn(async () =>
      Response.json(
        { success: false, errors: [{ message: 'daily allocation used' }] },
        { status: 429 },
      ),
    ) as unknown as typeof fetch;
    const schnell = model(SCHNELL);
    const provider = createCloudflareProvider('acct', 'secret', fetchImpl);
    await expect(
      provider.submit({
        model: schnell,
        endpoint: schnell.endpoints[0],
        prompt: 'p',
        images: [],
        aspectRatio: 'auto',
        loop: false,
      }),
    ).rejects.toThrow(GENERATION_ERRORS.providerSaid(CF, 'daily allocation used'));
  });

  it('needs both the account ID and the token', () => {
    expect(getGenerationProvider('cloudflare', { CLOUDFLARE_ACCOUNT_ID: 'a' })).toBeNull();
    expect(
      getGenerationProvider('cloudflare', {
        CLOUDFLARE_ACCOUNT_ID: 'a',
        CLOUDFLARE_API_TOKEN: ' ',
      }),
    ).toBeNull();
    expect(
      getGenerationProvider('cloudflare', {
        CLOUDFLARE_ACCOUNT_ID: 'a',
        CLOUDFLARE_API_TOKEN: 't',
      }),
    ).not.toBeNull();
    expect(providerKeyStatus({ FAL_KEY: 'k', CLOUDFLARE_ACCOUNT_ID: 'a' })).toEqual({
      providers: {
        fal: { keyConfigured: true },
        cloudflare: { keyConfigured: false },
        anthropic: { keyConfigured: false },
      },
    });
  });
});

// ─── Prompt Builder ────────────────────────────────────────────────────────────
describe('Prompt Builder', () => {
  const input = (overrides: Partial<PromptInput> = {}): PromptInput => ({
    outputType: 'image',
    loop: true,
    message: 'a sealed parcel',
    category: { label: 'Item', description: 'Something a player can hold.' },
    promo: null,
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
    const res = await handleGenerate(request({ notes, images }), deps(provider, files()));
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
      const res = await handleGenerate(body, deps(provider, storage));
      expect(res.status, error).toBe(400);
      expect(res.body).toEqual({ error });
    }
    expect(provider.submitted).toHaveLength(0);
    expect(await handleGenerate(request(), deps(null, storage))).toEqual({
      status: 503,
      body: { error: GENERATION_ERRORS.noKey('fal.ai', ['FAL_KEY']) },
    });
  });

  it('asks the model’s own provider, and stores a result that came back at once', async () => {
    const fal = fakeProvider();
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);
    const cloudflare = fakeProvider(undefined, { data: png, mimeType: 'image/png', width: 4 });
    const storage = files();
    const providerFor = (id: string) => (id === 'cloudflare' ? cloudflare : fal);
    const klein = '@cf/black-forest-labs/flux-2-klein-4b';
    const res = await handleGenerate(request({ modelId: klein }), { providerFor, storage });
    expect(res.status).toBe(202);
    expect(cloudflare.submitted).toHaveLength(1);
    expect(fal.submitted).toHaveLength(0);
    expect(storage.files.get(`p1/${JOB}.png`)).toEqual(png);
    // The first check finds the stored file without asking Cloudflare, even with no key set.
    const status = await handleJobStatus(
      {
        jobId: JOB,
        modelId: '@cf/black-forest-labs/flux-2-klein-4b',
        endpointId: '@cf/black-forest-labs/flux-2-klein-4b',
        projectId: 'p1',
        outputType: 'image',
      },
      deps(null, storage),
    );
    expect(status.body).toMatchObject({ status: 'succeeded', file: { key: `p1/${JOB}.png` } });
    expect(cloudflare.checks).toBe(0);
    // A Cloudflare model without Cloudflare keys names the right variables.
    expect(
      (
        await handleGenerate(
          request({ modelId: '@cf/black-forest-labs/flux-1-schnell' }),
          deps(null, storage),
        )
      ).body,
    ).toEqual({
      error: GENERATION_ERRORS.noKey('Cloudflare Workers AI', [
        'CLOUDFLARE_ACCOUNT_ID',
        'CLOUDFLARE_API_TOKEN',
      ]),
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
    expect((await handleJobStatus(query, deps(provider, storage))).body).toEqual({
      status: 'queued',
      position: 2,
    });
    provider.state = { state: 'running' };
    expect((await handleJobStatus(query, deps(provider, storage))).body).toEqual({
      status: 'running',
    });
    provider.state = {
      state: 'succeeded',
      output: { url: 'https://v3.fal.media/x.png', width: 8, height: 8 },
    };
    const done = await handleJobStatus(query, deps(provider, storage, png()));
    expect(done.body).toMatchObject({
      status: 'succeeded',
      file: { key: `p1/${JOB}.png`, width: 8 },
    });
    const checks = provider.checks;
    // Checking again finds the stored copy without asking the provider.
    expect((await handleJobStatus(query, deps(provider, storage))).body).toMatchObject({
      status: 'succeeded',
    });
    expect(provider.checks).toBe(checks);
  });

  it('reports failures, and refuses unknown jobs, models, and endpoints', async () => {
    const provider = fakeProvider({ state: 'failed', error: 'nope' });
    const storage = memoryFiles();
    expect((await handleJobStatus(query, deps(provider, storage))).body).toEqual({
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
      const res = await handleJobStatus({ ...query, ...bad }, deps(provider, storage));
      expect(res.status).toBe(400);
    }
  });
});

// ─── Panel logic and the store ─────────────────────────────────────────────────
/** The image/video request a prepared generation would send, if any. */
const bodyOf = (p: PreparedGeneration) => (p.request?.kind === 'generate' ? p.request.body : null);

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
    expect(bodyOf(prepared)?.notes.map((x) => x.name)).toEqual(['Note 3', 'Note 6', 'Note 10']);
    expect(bodyOf(prepared)?.images.map((x) => x.name)).toEqual(['Image 1', 'Image 8', 'Image 5']);
    expect(bodyOf(prepared)?.category?.label).toBe(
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
    expect(bodyOf(capped)?.images).toHaveLength(4);
    expect(capped.hints).toContain(
      GENERATION_PANEL_TEXT.imagesCapped('FLUX.1 Kontext [pro]', 4, 6),
    );
    expect(prepareGeneration(ctx([], NANO_PRO, { message: '' }))).toMatchObject({
      request: null,
      problem: GENERATION_PANEL_TEXT.needsInput,
    });
    expect(
      prepareGeneration(ctx([notes[0].id], KLING, { outputType: 'video_loop' })),
    ).toMatchObject({
      request: null,
      problem: GENERATION_PANEL_TEXT.needsImage,
    });
    const withVideo = prepareGeneration(
      ctx([video.id, images[1].id, images[2].id], KLING, { outputType: 'video_loop' }),
    );
    expect(withVideo.hints).toEqual([
      GENERATION_PANEL_TEXT.startFrame('Image 2', 1),
      GENERATION_PANEL_TEXT.videosDescribed,
    ]);
    expect(bodyOf(withVideo)?.images.map((i) => i.name)).toEqual(['Image 2']);
    expect(bodyOf(withVideo)?.durationSeconds).toBe(5);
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
      request: { kind: 'generate', body: request() },
      draft: { ...defaultDraft(project), categoryId: 'item' },
      inputAssetIds: inputs,
    });
    expect(job).toMatchObject({ status: 'queued', providerJobId: JOB, prompt: 'the prompt' });

    await store.poll(job.id);
    expect(useGenerationStore.getState().jobs[0]).toMatchObject({
      status: 'succeeded',
      output: { key: `p1/${JOB}.png` },
    });

    const asset = await store.save(job.id, { label: 'Item', onReferenceBoard: false });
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
    expect((await store.save(job.id, { label: 'Item', onReferenceBoard: false }))?.id).toBe(
      asset!.id,
    );
    expect(useAssetStore.getState().assets).toHaveLength(1);

    // Removing a saved entry keeps its file; discarding an unsaved one deletes it once the
    // Undo window closes.
    store.discard(job.id);
    await commitPendingChanges();
    expect(calls.filter((c) => c.startsWith('DELETE'))).toHaveLength(0);
    const second = await store.start({
      projectId: 'p1',
      request: { kind: 'generate', body: request() },
      draft: defaultDraft(project),
      inputAssetIds: [],
    });
    await store.poll(second.id);
    // Undo puts the entry back and deletes nothing.
    store.discard(second.id);
    expect(useGenerationStore.getState().jobs.map((j) => j.id)).not.toContain(second.id);
    useToastStore.getState().act(useToastStore.getState().toasts.at(-1)!.id);
    expect(useGenerationStore.getState().jobs.map((j) => j.id)).toContain(second.id);
    expect(calls.filter((c) => c.startsWith('DELETE'))).toHaveLength(0);
    store.discard(second.id);
    expect(calls.filter((c) => c.startsWith('DELETE'))).toHaveLength(0);
    await commitPendingChanges();
    expect(calls.filter((c) => c.startsWith('DELETE'))).toEqual([
      `DELETE /api/files/p1/${JOB}.png`,
    ]);
  });

  it('keeps the error when a job can’t be sent', async () => {
    const error = GENERATION_ERRORS.noKey('fal.ai', ['FAL_KEY']);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ error }, { status: 503 })),
    );
    const job = await useGenerationStore.getState().start({
      projectId: 'p1',
      request: { kind: 'generate', body: request() },
      draft: defaultDraft(project),
      inputAssetIds: [],
    });
    expect(job).toMatchObject({ status: 'failed', error });
  });
});

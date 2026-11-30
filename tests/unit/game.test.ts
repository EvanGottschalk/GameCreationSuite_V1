import { describe, expect, it } from 'vitest';
import { GAME_TUNING, PHONE_PRESETS, PLAY_ERRORS } from '@config/game_config';
import { UI_PROFILE_DEFAULTS } from '@config/game_platform_config';
import { resolveChoices, frameScale } from '@/features/preview/devicePreviewStore';
import { phoneSize } from '@/features/preview/DeviceFrames';
import {
  detectProfile,
  needsRotation,
  parsePlayParams,
  playQuery,
  rotateInsets,
} from '@/game/playParams';
import { templateIdFor } from '@/game/registry';
import {
  coverScale,
  fitScale,
  joystickVelocity,
  pickRoles,
  shownAssets,
  spawnPoints,
  steer,
} from '@/game/templates/phaser2d/plan';
import { buildManifest, gameManifestSchema, resolveProfiles } from '@/lib/game/manifest';
import type { Asset } from '@/lib/schemas/asset';
import { defaultProjectSettings, projectSchema, type Project } from '@/lib/schemas/project';
import { handleGetManifest, handlePutManifest } from '@/lib/server/play/handlers';
import type { ManifestStore } from '@/lib/server/play/manifestStore';

const project: Project = {
  id: 'p1',
  name: 'Neon Courier',
  description: '',
  tags: [],
  coverAssetId: null,
  gameType: '2d',
  platformFocus: 'mobile_first',
  settings: defaultProjectSettings(),
  archived: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};
const KEY = (n: number, ext = 'png') =>
  `p1/${String(n).padStart(8, '0')}-e89b-42d3-a456-426614174000.${ext}`;

let n = 0;
function asset(patch: Partial<Asset> = {}): Asset {
  n += 1;
  return {
    id: `a${n}`,
    projectId: 'p1',
    name: `Asset ${n}`,
    description: '',
    purpose: 'game',
    categoryId: 'character',
    promoType: null,
    tags: [],
    kind: 'image',
    text: null,
    file: { key: KEY(n), mimeType: 'image/png', size: 1, width: 64, height: 32 },
    source: 'generated',
    lineage: null,
    onReferenceBoard: false,
    pinnedReferenceIds: [],
    createdAt: `2026-01-0${(n % 9) + 1}T00:00:00.000Z`,
    updatedAt: '',
    ...patch,
  };
}

// ─── Profiles ──────────────────────────────────────────────────────────────────
describe('UI profiles', () => {
  it('follow the Platform Focus, with the project’s own choices on top', () => {
    expect(resolveProfiles(project)).toEqual(UI_PROFILE_DEFAULTS.mobile_first);
    const web = { ...project, platformFocus: 'web_first' as const };
    expect(resolveProfiles(web).desktop.orientation).toBe('landscape');
    const own = {
      ...project,
      settings: {
        ...project.settings,
        gameProfiles: { mobile: { controls: 'tap' as const }, desktop: { size: 'large' as const } },
      },
    };
    expect(resolveProfiles(own)).toMatchObject({
      mobile: { controls: 'tap', orientation: 'portrait' },
      desktop: { size: 'large', controls: 'keyboard' },
    });
  });

  it('are added to projects stored before Phase 7', () => {
    const { gameProfiles, ...old } = defaultProjectSettings();
    expect(gameProfiles).toEqual({ mobile: {}, desktop: {} });
    const parsed = projectSchema.parse({ ...project, settings: old });
    expect(parsed.settings.gameProfiles).toEqual({ mobile: {}, desktop: {} });
  });
});

// ─── Manifest ──────────────────────────────────────────────────────────────────
describe('game manifest', () => {
  const uploadedOld = asset({ source: 'uploaded', createdAt: '2026-02-01T00:00:00.000Z' });
  const generatedOld = asset({ createdAt: '2026-01-01T00:00:00.000Z' });
  const generatedNew = asset({ createdAt: '2026-03-01T00:00:00.000Z' });
  const setting = asset({ categoryId: 'setting' });
  const skipped = [
    asset({ purpose: 'promo' }),
    asset({ kind: 'text', file: null, text: 'note' }),
    asset({ kind: 'video', file: { key: KEY(90, 'mp4'), mimeType: 'video/mp4', size: 1 } }),
    asset({ categoryId: null }),
    asset({ projectId: 'p2' }),
  ];
  const all = [uploadedOld, generatedOld, generatedNew, setting, ...skipped];

  it('lists categorized game images, generated first, then newest', () => {
    const m = buildManifest(project, all);
    expect(gameManifestSchema.safeParse(m).success).toBe(true);
    // Uploaded comes after every generated asset, even though it's newer than one of them.
    expect(m.assets.at(-1)!.id).toBe(uploadedOld.id);
    const characters = m.assets.filter((a) => a.category === 'character').map((a) => a.id);
    expect(characters).toEqual([generatedNew.id, generatedOld.id, uploadedOld.id]);
    expect(m.assets).toHaveLength(4);
    expect(m.assets[0]).toMatchObject({ url: `/api/files/${generatedNew.file!.key}`, width: 64 });
    expect(m.profiles).toEqual(resolveProfiles(project));
  });

  it('has a revision that changes only when the content does', () => {
    const a = buildManifest(project, all);
    expect(buildManifest(project, [...all].reverse()).revision).toBe(a.revision);
    expect(buildManifest(project, all.slice(1)).revision).not.toBe(a.revision);
    const renamed = {
      ...project,
      settings: {
        ...project.settings,
        gameProfiles: { mobile: { size: 'compact' as const }, desktop: {} },
      },
    };
    expect(buildManifest(renamed, all).revision).not.toBe(a.revision);
  });
});

function memoryStore(initial: Record<string, string> = {}): ManifestStore & {
  data: Map<string, string>;
} {
  const data = new Map(Object.entries(initial));
  return {
    data,
    async get(id) {
      return data.get(id) ?? null;
    },
    async put(id, json) {
      data.set(id, json);
    },
  };
}

describe('manifest routes', () => {
  const manifest = buildManifest(project, [asset(), asset({ categoryId: 'item' })]);

  it('stores a valid manifest and serves it back', async () => {
    const store = memoryStore();
    expect(await handlePutManifest('p1', manifest, store)).toEqual({ status: 204, body: null });
    expect(await handleGetManifest('p1', store)).toEqual({ status: 200, body: manifest });
  });

  it('refuses manifests that point outside the project or its file route', async () => {
    const store = memoryStore();
    const bad = (patch: object) => ({
      ...manifest,
      assets: [{ ...manifest.assets[0], ...patch }],
    });
    const fail = { status: 400, body: { error: PLAY_ERRORS.badRequest } };
    expect(await handlePutManifest('p2', manifest, store)).toEqual(fail);
    expect(await handlePutManifest('../x', manifest, store)).toEqual(fail);
    expect(await handlePutManifest('p1', { nope: 1 }, store)).toEqual(fail);
    const foreign = KEY(1).replace('p1/', 'p2/');
    expect(
      await handlePutManifest('p1', bad({ fileKey: foreign, url: `/api/files/${foreign}` }), store),
    ).toEqual(fail);
    expect(
      await handlePutManifest('p1', bad({ url: 'https://elsewhere.example/x.png' }), store),
    ).toEqual(fail);
    const video = KEY(1, 'mp4');
    expect(
      await handlePutManifest('p1', bad({ fileKey: video, url: `/api/files/${video}` }), store),
    ).toEqual(fail);
    expect(store.data.size).toBe(0);
  });

  it('says “not built” for a missing or unreadable manifest', async () => {
    const notBuilt = { status: 404, body: { error: PLAY_ERRORS.notBuilt } };
    expect(await handleGetManifest('p1', memoryStore())).toEqual(notBuilt);
    expect(await handleGetManifest('p1', memoryStore({ p1: '{broken' }))).toEqual(notBuilt);
    expect(await handleGetManifest('p1', memoryStore({ p1: '{"version":9}' }))).toEqual(notBuilt);
  });
});

// ─── /play ─────────────────────────────────────────────────────────────────────
describe('play page parameters', () => {
  it('reads the forced profile and safe areas, ignoring bad values', () => {
    const safe = { top: 59, right: 0, bottom: 34, left: 0 };
    expect(parsePlayParams(`?${playQuery('mobile', safe)}`)).toEqual({ profile: 'mobile', safe });
    expect(parsePlayParams(`?${playQuery('desktop')}`)).toEqual({ profile: 'desktop', safe: null });
    expect(parsePlayParams('?profile=tv&safe=1,2,3')).toEqual({ profile: null, safe: null });
    expect(parsePlayParams('?safe=1,2,-3,4').safe).toBeNull();
  });

  it('detects phones, locked orientations, and turned insets', () => {
    expect(detectProfile({ coarsePointer: true, canHover: false })).toBe('mobile');
    expect(detectProfile({ coarsePointer: false, canHover: true })).toBe('desktop');
    expect(detectProfile({ coarsePointer: true, canHover: true })).toBe('desktop');
    expect(needsRotation('portrait', 800, 400)).toBe(true);
    expect(needsRotation('portrait', 400, 800)).toBe(false);
    expect(needsRotation('landscape', 400, 800)).toBe(true);
    expect(rotateInsets({ top: 59, right: 0, bottom: 34, left: 0 })).toEqual({
      top: 0,
      right: 34,
      bottom: 0,
      left: 59,
    });
  });

  it('has a template for 2D games and none for 3D yet', () => {
    expect(templateIdFor('2d')).toBe('phaser2d');
    expect(templateIdFor('3d')).toBeNull();
  });
});

// ─── Starter game ──────────────────────────────────────────────────────────────
describe('starter 2D game', () => {
  it('casts the best Character, Setting, Items, and Objects', () => {
    const hero = asset();
    const city = asset({ categoryId: 'setting' });
    const key = asset({ categoryId: 'item' });
    const gem = asset({ categoryId: 'item' });
    const crate = asset({ categoryId: 'object' });
    const roles = pickRoles(buildManifest(project, [hero, city, key, gem, crate]));
    expect(roles.player?.id).toBe(hero.id);
    expect(roles.background?.id).toBe(city.id);
    expect(roles.collectibles).toHaveLength(GAME_TUNING.collectibles);
    expect(new Set(roles.collectibles.map((a) => a.id))).toEqual(new Set([key.id, gem.id]));
    expect(roles.obstacles.every((a) => a.id === crate.id)).toBe(true);
    expect(shownAssets(roles).sort()).toEqual([hero.id, city.id, key.id, gem.id, crate.id].sort());
    expect(pickRoles(buildManifest(project, []))).toEqual({
      player: null,
      background: null,
      collectibles: [],
      obstacles: [],
    });
  });

  it('sizes, spawns, and moves things', () => {
    expect(fitScale(200, 100, 50)).toBe(0.25);
    expect(coverScale(100, 100, 720, 1280)).toBe(12.8);
    let seed = 1;
    const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const points = spawnPoints(
      5,
      { width: 720, height: 1280, margin: 50 },
      [{ x: 360, y: 900 }],
      150,
      random,
    );
    expect(points).toHaveLength(5);
    for (const p of points) {
      expect(p.x).toBeGreaterThanOrEqual(50);
      expect(p.x).toBeLessThanOrEqual(670);
      expect(Math.hypot(p.x - 360, p.y - 900)).toBeGreaterThanOrEqual(150);
    }
    expect(steer({ x: 0, y: 0 }, { x: 3, y: 4 }, 10, 1)).toEqual({ x: 6, y: 8 });
    expect(steer({ x: 0, y: 0 }, { x: 0.5, y: 0 }, 10, 1)).toEqual({ x: 0, y: 0 });
    expect(joystickVelocity(35, 0, 70, 400)).toEqual({ x: 200, y: 0 });
    expect(joystickVelocity(0, 500, 70, 400)).toEqual({ x: 0, y: 400 });
  });
});

// ─── Device Preview ────────────────────────────────────────────────────────────
describe('Device Preview', () => {
  it('fits frames without enlarging them, and turns phones sideways', () => {
    expect(frameScale(400, 800, 200, 1000, 1)).toBe(0.5);
    expect(frameScale(400, 800, 2000, 2000, 1)).toBe(1);
    expect(frameScale(400, 800, 0, 100, 1)).toBe(0);
    const phone = PHONE_PRESETS[0];
    expect(phoneSize(phone, true).viewport).toEqual({ width: phone.height, height: phone.width });
  });

  it('falls back to the first presets for unknown devices', () => {
    expect(resolveChoices({ phoneId: 'gone', desktopId: 'gone', view: 'phone' })).toMatchObject({
      phoneId: PHONE_PRESETS[0].id,
      view: 'phone',
      landscape: false,
    });
  });
});

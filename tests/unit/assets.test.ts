import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ASSETS_STORAGE_KEY, UPLOAD_RULES, selectionSummary } from '@config/assets_config';
import {
  copyInputs,
  countByKind,
  EMPTY_FILTERS,
  filterAssets,
  NO_CATEGORY,
  pickAssets,
  unusedFileKeys,
  usedTags,
} from '@/features/assets/assetQuery';
import { useSelectionStore } from '@/features/assets/selectionStore';
import {
  isValidFileKey,
  makeFileKey,
  mimeTypeForKey,
  projectIdOfKey,
  uploadKindFor,
} from '@/lib/files/fileKeys';
import { createLocalAssetRepository } from '@/lib/repositories/localAssetRepository';
import { fileDisplayName, noteName, type Asset, type NewAsset } from '@/lib/schemas/asset';
import { parseRange } from '@/lib/server/range';
import { createDiskStorageService } from '@/lib/server/storage/diskStorageService';
import type { StorageService } from '@/lib/server/storage/StorageService';
import { checkUploadToken, makeUploadToken } from '@/lib/server/storage/uploadToken';
import { handleUploadRequest } from '@/lib/server/uploads';

const UUID = '123e4567-e89b-42d3-a456-426614174000';

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    data,
  };
}

function note(overrides: Partial<NewAsset> = {}): NewAsset {
  return {
    projectId: 'p1',
    name: 'Hero notes',
    description: '',
    purpose: 'game',
    categoryId: 'character',
    promoType: null,
    tags: [],
    kind: 'text',
    text: 'A courier on a hover-bike.',
    file: null,
    source: 'uploaded',
    lineage: null,
    onReferenceBoard: true,
    ...overrides,
  };
}

function image(key: string, overrides: Partial<NewAsset> = {}): NewAsset {
  return note({
    name: 'Portrait',
    kind: 'image',
    text: null,
    file: { key, mimeType: 'image/png', size: 10 },
    ...overrides,
  });
}

function asAsset(input: NewAsset, id: string, createdAt = '2026-01-01T00:00:00.000Z'): Asset {
  return {
    ...input,
    pinnedReferenceIds: input.pinnedReferenceIds ?? [],
    id,
    createdAt,
    updatedAt: createdAt,
  };
}

describe('asset names', () => {
  it('names notes by title, else by their first words', () => {
    expect(noteName(' Hero ', 'ignored')).toBe('Hero');
    expect(noteName('', 'one two three four five six seven eight')).toBe(
      'one two three four five six',
    );
  });

  it('names uploads after the file without its extension', () => {
    expect(fileDisplayName('hero-portrait.final.png')).toBe('hero-portrait.final');
    expect(fileDisplayName('.png')).toBe('.png');
  });
});

describe('local asset repository', () => {
  let ids = 0;
  const make = () => {
    const storage = memoryStorage();
    const repo = createLocalAssetRepository(
      () => storage,
      () => new Date('2026-11-29T10:00:00Z'),
      () => `a${++ids}`,
    );
    return { storage, repo };
  };

  it('creates, updates, and removes assets with normalized tags', async () => {
    const { repo } = make();
    const created = await repo.create(note({ tags: ['Hero', 'hero', ' Bike '] }));
    expect(created.tags).toEqual(['hero', 'bike']);
    const updated = await repo.update(created.id, { name: 'Courier', onReferenceBoard: false });
    expect(updated).toMatchObject({ name: 'Courier', onReferenceBoard: false });
    await repo.remove([created.id]);
    expect((await repo.list()).assets).toEqual([]);
  });

  it('rejects notes without text and media without a file', async () => {
    const { repo } = make();
    await expect(repo.create(note({ text: '  ' }))).rejects.toThrow();
    await expect(repo.create(note({ kind: 'image', text: null }))).rejects.toThrow();
    await expect(repo.update('missing', { name: 'x' })).rejects.toThrow();
  });

  it('creates many at once', async () => {
    const { repo } = make();
    const made = await repo.createMany([note(), image(`p1/${UUID}.png`)]);
    expect(made).toHaveLength(2);
    expect((await repo.list()).assets.map((a) => a.id)).toEqual(made.map((a) => a.id));
  });

  it('skips unreadable stored assets but keeps them', async () => {
    const { storage, repo } = make();
    await repo.create(note());
    const doc = JSON.parse(storage.data.get(ASSETS_STORAGE_KEY)!);
    doc.assets.push({ id: 'broken' });
    storage.data.set(ASSETS_STORAGE_KEY, JSON.stringify(doc));
    const { assets, skipped } = await repo.list();
    expect(assets).toHaveLength(1);
    expect(skipped).toBe(1);
    await repo.create(note());
    expect(JSON.parse(storage.data.get(ASSETS_STORAGE_KEY)!).assets).toContainEqual({
      id: 'broken',
    });
  });
});

describe('asset queries', () => {
  const a = asAsset(note({ tags: ['hero'] }), 'a', '2026-01-01');
  const b = asAsset(
    image(`p1/${UUID}.png`, { categoryId: null, tags: ['bike'] }),
    'b',
    '2026-01-02',
  );
  const c = asAsset(
    image(`p1/${UUID}.png`, { purpose: 'promo', source: 'generated', categoryId: 'item' }),
    'c',
    '2026-01-03',
  );
  const all = [a, b, c];

  it('filters by purpose, kind, source, category, tag, and text', () => {
    expect(filterAssets(all, { ...EMPTY_FILTERS, purpose: 'promo' })).toEqual([c]);
    expect(filterAssets(all, { ...EMPTY_FILTERS, kind: 'text' })).toEqual([a]);
    expect(filterAssets(all, { ...EMPTY_FILTERS, source: 'generated' })).toEqual([c]);
    expect(filterAssets(all, { ...EMPTY_FILTERS, categoryId: NO_CATEGORY })).toEqual([b]);
    expect(filterAssets(all, { ...EMPTY_FILTERS, categoryId: 'character' })).toEqual([a]);
    expect(filterAssets(all, { ...EMPTY_FILTERS, tag: 'bike' })).toEqual([b]);
    expect(filterAssets(all, { ...EMPTY_FILTERS, search: 'HOVER' })).toEqual([a]);
  });

  it('counts kinds, lists tags, and picks in order', () => {
    expect(countByKind(all)).toEqual({ text: 1, image: 2 });
    expect(usedTags(all)).toEqual(['bike', 'hero']);
    expect(pickAssets(all, ['c', 'gone', 'a'])).toEqual([c, a]);
  });

  it('only frees files no remaining asset uses', () => {
    // b and c share one file (as after duplicating a project).
    expect(unusedFileKeys([b], [a, c])).toEqual([]);
    expect(unusedFileKeys([b, c], [a])).toEqual([`p1/${UUID}.png`]);
  });

  it('copies assets into another project without ids or dates', () => {
    const [copy] = copyInputs([b], 'p2');
    expect(copy.projectId).toBe('p2');
    expect(copy).not.toHaveProperty('id');
    expect(copy).not.toHaveProperty('createdAt');
    expect(copy.file).toEqual(b.file);
    expect(copy.file).not.toBe(b.file);
  });

  it('summarizes a selection', () => {
    expect(selectionSummary({ text: 3, image: 1 })).toBe('3 notes, 1 image selected');
    expect(selectionSummary({})).toBe('Nothing selected');
  });
});

describe('selection store', () => {
  it('toggles, adds, clears, and forgets', () => {
    const s = useSelectionStore.getState();
    s.toggle('p1', 'a');
    s.setMany('p1', ['b', 'c', 'a'], true);
    expect(useSelectionStore.getState().selected.p1).toEqual(['a', 'b', 'c']);
    s.toggle('p1', 'b');
    s.focus('p1', 'c');
    s.forget(['c']);
    expect(useSelectionStore.getState().selected.p1).toEqual(['a']);
    expect(useSelectionStore.getState().focused.p1).toBeNull();
    s.clear('p1');
    expect(useSelectionStore.getState().selected.p1).toEqual([]);
    s.forgetProject('p1');
    expect(useSelectionStore.getState().selected).not.toHaveProperty('p1');
  });
});

describe('file keys', () => {
  it('makes and recognizes keys for allowed types', () => {
    const key = makeFileKey('p1', UUID, 'image/png');
    expect(key).toBe(`p1/${UUID}.png`);
    expect(isValidFileKey(key)).toBe(true);
    expect(mimeTypeForKey(key)).toBe('image/png');
    expect(projectIdOfKey(key)).toBe('p1');
    expect(uploadKindFor('video/webm')).toBe('video');
    expect(uploadKindFor('image/svg+xml')).toBeNull();
  });

  it('refuses keys that could escape the storage folder or have other types', () => {
    for (const bad of [
      `../${UUID}.png`,
      `p1/../${UUID}.png`,
      `p1/${UUID}.svg`,
      `p1/sub/${UUID}.png`,
      `p1\\${UUID}.png`,
      `/etc/${UUID}.png`,
      `p1/${UUID}.png/`,
    ]) {
      expect(isValidFileKey(bad), bad).toBe(false);
    }
    expect(() => makeFileKey('../x', UUID, 'image/png')).toThrow();
    expect(() => makeFileKey('p1', UUID, 'text/html')).toThrow();
  });
});

describe('parseRange', () => {
  it('reads start-end, open-ended, and suffix ranges', () => {
    expect(parseRange('bytes=0-9', 100)).toEqual({ start: 0, end: 9 });
    expect(parseRange('bytes=90-', 100)).toEqual({ start: 90, end: 99 });
    expect(parseRange('bytes=-10', 100)).toEqual({ start: 90, end: 99 });
    expect(parseRange('bytes=50-500', 100)).toEqual({ start: 50, end: 99 });
  });

  it('ignores missing or odd headers and flags impossible ranges', () => {
    expect(parseRange(null, 100)).toBeUndefined();
    expect(parseRange('bytes=0-1,5-6', 100)).toBeUndefined();
    expect(parseRange('bytes=100-', 100)).toBe('unsatisfiable');
    expect(parseRange('bytes=9-1', 100)).toBe('unsatisfiable');
  });
});

describe('uploads', () => {
  const signed: { key: string; mimeType: string; size: number }[] = [];
  const fakeStorage: StorageService = {
    put: async () => ({ size: 0 }),
    get: async () => null,
    size: async () => null,
    remove: async () => undefined,
    signUpload: async (key, mimeType, size) => {
      signed.push({ key, mimeType, size });
      return { url: `https://bucket.example/${key}?sig`, headers: { 'Content-Type': mimeType } };
    },
    signDownload: async () => null,
  };
  const request = (mimeType: string, size: number, projectId = 'p1') => ({
    projectId,
    mimeType,
    size,
  });

  it('signs an upload for allowed files under a fresh key', async () => {
    const res = await handleUploadRequest(request('image/png', 8), fakeStorage, () => UUID);
    expect(res).toEqual({
      status: 201,
      body: {
        key: `p1/${UUID}.png`,
        url: `https://bucket.example/p1/${UUID}.png?sig`,
        headers: { 'Content-Type': 'image/png' },
      },
    });
    expect(signed).toContainEqual({ key: `p1/${UUID}.png`, mimeType: 'image/png', size: 8 });
  });

  it('rejects empty requests, bad projects, wrong types, and oversized files', async () => {
    expect((await handleUploadRequest(null, fakeStorage)).status).toBe(400);
    expect((await handleUploadRequest(request('image/png', 0), fakeStorage)).status).toBe(400);
    expect((await handleUploadRequest(request('image/png', 4, '../etc'), fakeStorage)).status).toBe(
      400,
    );
    expect((await handleUploadRequest(request('image/svg+xml', 4), fakeStorage)).status).toBe(415);
    const huge = request('image/png', UPLOAD_RULES.image.maxBytes + 1);
    expect((await handleUploadRequest(huge, fakeStorage)).status).toBe(413);
  });
});

describe('local upload tokens', () => {
  const key = `p1/${UUID}.png`;
  const secret = Buffer.from('test-secret');
  const now = Date.UTC(2026, 10, 30);

  it('accepts the exact key, type, and size it was made for', () => {
    const token = makeUploadToken(key, 'image/png', 42, now, secret);
    expect(checkUploadToken(token, key, 'image/png', now, secret)).toBe(42);
  });

  it('refuses another key or type, a forged size, and expired tokens', () => {
    const token = makeUploadToken(key, 'image/png', 42, now, secret);
    expect(checkUploadToken(token, `p1/${UUID}.jpg`, 'image/png', now, secret)).toBeNull();
    expect(checkUploadToken(token, key, 'image/jpeg', now, secret)).toBeNull();
    const [expires, , signature] = token.split('.');
    expect(
      checkUploadToken(`${expires}.999.${signature}`, key, 'image/png', now, secret),
    ).toBeNull();
    expect(checkUploadToken(token, key, 'image/png', now + 24 * 3600_000, secret)).toBeNull();
    expect(checkUploadToken(token, key, 'image/png', now, Buffer.from('other'))).toBeNull();
  });
});

describe('disk storage service', () => {
  let root: string;
  beforeAll(async () => {
    root = await mkdtemp(path.join(os.tmpdir(), 'gcs-storage-'));
  });
  afterAll(async () => {
    await rm(root, { recursive: true, force: true });
  });

  const streamOf = (text: string) => new Blob([text]).stream();

  it('writes, reads whole and partial files, and deletes them', async () => {
    const storage = createDiskStorageService(root);
    const key = `p1/${UUID}.png`;
    expect(await storage.put(key, streamOf('0123456789'))).toEqual({ size: 10 });
    expect(await readFile(path.join(root, key), 'utf8')).toBe('0123456789');
    expect(await storage.size(key)).toBe(10);

    const whole = await storage.get(key);
    expect(await new Response(whole!.body).text()).toBe('0123456789');
    const part = await storage.get(key, { start: 2, end: 4 });
    expect(await new Response(part!.body).text()).toBe('234');

    await storage.remove(key);
    expect(await storage.get(key)).toBeNull();
    await storage.remove(key); // Removing twice is fine.
  });

  it('never overwrites a key and refuses paths outside its folder', async () => {
    const storage = createDiskStorageService(root);
    const key = `p2/${UUID}.png`;
    await storage.put(key, streamOf('a'));
    await expect(storage.put(key, streamOf('b'))).rejects.toThrow();
    expect(await readFile(path.join(root, key), 'utf8')).toBe('a');
    await expect(storage.put('../escape.png', streamOf('x'))).rejects.toThrow();
  });
});

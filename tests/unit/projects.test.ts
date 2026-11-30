import { describe, expect, it } from 'vitest';
import { BUILT_IN_CATEGORIES, DEFAULT_CATEGORY_ID } from '@config/asset_categories_config';
import { GAME_TYPES, PLATFORM_FOCUSES } from '@config/game_platform_config';
import { PROJECT_LIMITS, PROJECTS_STORAGE_KEY } from '@config/projects_config';
import {
  categoryLabelTaken,
  removeCustomCategory,
  resolveCategories,
} from '@/features/projects/categories';
import { monogram, queryProjects, relativeTime } from '@/features/projects/projectQuery';
import {
  createLocalProjectRepository,
  type KeyValueStorage,
} from '@/lib/repositories/localProjectRepository';
import { defaultProjectSettings, normalizeTags, type NewProject } from '@/lib/schemas/project';

function memoryStorage(initial: Record<string, string> = {}) {
  const data = { ...initial };
  const storage: KeyValueStorage = {
    getItem: (k) => data[k] ?? null,
    setItem: (k, v) => {
      data[k] = v;
    },
  };
  return { data, storage };
}

function repo(initial?: Record<string, string>) {
  const mem = memoryStorage(initial);
  let clock = Date.parse('2026-11-29T10:00:00Z');
  let n = 0;
  const repository = createLocalProjectRepository(
    () => mem.storage,
    () => new Date((clock += 60_000)),
    () => `p${++n}`,
  );
  return { repository, mem };
}

const input: NewProject = {
  name: 'Neon Drift',
  description: 'Hover-bike racing',
  tags: ['Racing', 'racing ', 'neon'],
  gameType: '2d',
  platformFocus: 'mobile_first',
};

describe('game and platform config', () => {
  it('has 2D available and 3D marked coming soon', () => {
    expect(GAME_TYPES.find((t) => t.id === '2d')?.available).toBe(true);
    expect(GAME_TYPES.find((t) => t.id === '3d')?.available).toBe(false);
  });

  it('offers mobile first and web first', () => {
    expect(PLATFORM_FOCUSES.map((f) => f.id)).toEqual(['mobile_first', 'web_first']);
  });

  it('defines the four built-in categories, including the default', () => {
    expect(BUILT_IN_CATEGORIES.map((c) => c.id)).toEqual([
      'character',
      'item',
      'object',
      'setting',
    ]);
    expect(BUILT_IN_CATEGORIES.some((c) => c.id === DEFAULT_CATEGORY_ID)).toBe(true);
  });
});

describe('local project repository', () => {
  it('creates projects with defaults and normalized tags', async () => {
    const { repository } = repo();
    const p = await repository.create(input);
    expect(p).toMatchObject({
      id: 'p1',
      tags: ['racing', 'neon'],
      archived: false,
      coverAssetId: null,
      settings: defaultProjectSettings(),
    });
    expect((await repository.list()).projects).toHaveLength(1);
  });

  it('updates, duplicates, archives, and removes', async () => {
    const { repository } = repo();
    const p = await repository.create(input);
    const updated = await repository.update(p.id, {
      name: 'Neon Drift 2',
      platformFocus: 'web_first',
    });
    expect(updated.name).toBe('Neon Drift 2');
    expect(updated.updatedAt > p.updatedAt).toBe(true);

    const copy = await repository.duplicate(p.id, 'Copy');
    expect(copy).toMatchObject({ id: 'p2', name: 'Copy', platformFocus: 'web_first' });

    await repository.update(p.id, { archived: true });
    expect((await repository.get(p.id))?.archived).toBe(true);

    await repository.remove(p.id);
    expect((await repository.list()).projects.map((x) => x.id)).toEqual(['p2']);
  });

  it('rejects invalid updates and unknown ids', async () => {
    const { repository } = repo();
    const p = await repository.create(input);
    await expect(repository.update(p.id, { name: '  ' })).rejects.toThrow();
    await expect(repository.update('nope', { name: 'x' })).rejects.toThrow();
  });

  it('skips unreadable stored projects without deleting them', async () => {
    const { repository, mem } = repo();
    await repository.create(input);
    const doc = JSON.parse(mem.data[PROJECTS_STORAGE_KEY]);
    doc.projects.push({ id: 'broken' });
    mem.data[PROJECTS_STORAGE_KEY] = JSON.stringify(doc);

    const { projects, skipped } = await repository.list();
    expect(projects).toHaveLength(1);
    expect(skipped).toBe(1);

    await repository.create({ ...input, name: 'Second' });
    const after = JSON.parse(mem.data[PROJECTS_STORAGE_KEY]);
    expect(after.projects).toContainEqual({ id: 'broken' });
  });
});

describe('queryProjects', () => {
  const base = { search: '', sort: 'updated' as const, showArchived: false };
  const make = (name: string, updated: string, extra = {}) => ({
    id: name,
    name,
    description: '',
    tags: [] as string[],
    coverAssetId: null,
    gameType: '2d' as const,
    platformFocus: 'web_first' as const,
    settings: defaultProjectSettings(),
    archived: false,
    createdAt: updated,
    updatedAt: updated,
    ...extra,
  });
  const list = [
    make('Beta', '2026-01-02'),
    make('alpha', '2026-01-03', { tags: ['puzzle'] }),
    make('Gamma', '2026-01-01', { archived: true }),
  ];

  it('hides archived projects unless asked', () => {
    expect(queryProjects(list, base).map((p) => p.name)).toEqual(['alpha', 'Beta']);
    expect(queryProjects(list, { ...base, showArchived: true })).toHaveLength(3);
  });

  it('searches names, descriptions, and tags', () => {
    expect(queryProjects(list, { ...base, search: 'PUZ' }).map((p) => p.name)).toEqual(['alpha']);
  });

  it('sorts by name ignoring case', () => {
    expect(queryProjects(list, { ...base, sort: 'name' }).map((p) => p.name)).toEqual([
      'alpha',
      'Beta',
    ]);
  });
});

describe('categories', () => {
  it('applies overrides and appends custom categories', () => {
    const settings = {
      ...defaultProjectSettings(),
      categoryOverrides: { item: 'Pixel-art pickups only.' },
      customCategories: [{ id: 'custom-1', label: 'Vehicle', summary: '', aiDescription: 'Cars.' }],
    };
    const resolved = resolveCategories(settings);
    expect(resolved.find((c) => c.id === 'item')).toMatchObject({
      aiDescription: 'Pixel-art pickups only.',
      overridden: true,
    });
    expect(resolved.at(-1)).toMatchObject({ id: 'custom-1', builtIn: false });
    expect(categoryLabelTaken(settings, 'vehicle')).toBe(true);
    expect(categoryLabelTaken(settings, 'CHARACTER')).toBe(true);
    expect(categoryLabelTaken(settings, 'Vehicle', 'custom-1')).toBe(false);
  });

  it('resets the default category when its custom category is removed', () => {
    const settings = {
      ...defaultProjectSettings(),
      defaultCategoryId: 'custom-1',
      customCategories: [{ id: 'custom-1', label: 'Vehicle', summary: '', aiDescription: 'Cars.' }],
    };
    const next = removeCustomCategory(settings, 'custom-1');
    expect(next.customCategories).toEqual([]);
    expect(next.defaultCategoryId).toBe(DEFAULT_CATEGORY_ID);
  });
});

describe('helpers', () => {
  it('normalizes tags and caps their number', () => {
    const many = Array.from({ length: PROJECT_LIMITS.tagsMax + 5 }, (_, i) => `t${i}`);
    expect(normalizeTags([' A ', 'a', '', 'b'])).toEqual(['a', 'b']);
    expect(normalizeTags(many)).toHaveLength(PROJECT_LIMITS.tagsMax);
  });

  it('builds monograms', () => {
    expect(monogram('Neon Drift')).toBe('ND');
    expect(monogram('zelda')).toBe('ZE');
  });

  it('formats relative times', () => {
    const now = new Date('2026-11-29T12:00:00Z');
    expect(relativeTime('2026-11-29T11:59:30Z', now)).toBe('just now');
    expect(relativeTime('2026-11-29T09:00:00Z', now)).toBe('3 hours ago');
  });
});

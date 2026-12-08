// Phase 10: undo, toasts with actions, load errors, and the small-screen panel choice.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The project store keeps the last-open project in localStorage, which Node doesn't have. It must
// exist before the store module loads (imports are hoisted above this file's other code).
vi.hoisted(() => {
  const data = new Map<string, string>();
  globalThis.localStorage = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  } as Storage;
});
import { COMPACT_DEFAULT_PANEL } from '@config/panel_config';
import { TOAST, UNDO_TEXT } from '@config/ui_config';
import { setAssetRepository, useAssetStore } from '@/features/assets/assetStore';
import { setProjectRepository, useProjectStore } from '@/features/projects/projectStore';
import { useLayoutStore } from '@/features/workspace/layoutStore';
import type { AssetRepository } from '@/lib/repositories/AssetRepository';
import { createLocalAssetRepository } from '@/lib/repositories/localAssetRepository';
import type { ProjectRepository } from '@/lib/repositories/ProjectRepository';
import type { NewAsset } from '@/lib/schemas/asset';
import { commitPendingChanges, withUndo } from '@/lib/undo';
import { useToastStore } from '@/stores/toastStore';
import { readPersistedUi } from '@/stores/uiStore';

function memoryKv() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
}

const image = (key: string, name: string): NewAsset => ({
  projectId: 'p1',
  name,
  description: '',
  purpose: 'game',
  categoryId: null,
  promoType: null,
  tags: [],
  kind: 'image',
  text: null,
  file: { key, mimeType: 'image/png', size: 4 },
  source: 'uploaded',
  lineage: null,
  onReferenceBoard: true,
});

const lastToast = () => useToastStore.getState().toasts.at(-1)!;
const clickUndo = () => useToastStore.getState().act(lastToast().id);

beforeEach(() => useToastStore.setState({ toasts: [] }));
afterEach(() => vi.unstubAllGlobals());

describe('toasts', () => {
  it('runs an action without onClose, and onClose for every other way out', () => {
    const closed: string[] = [];
    const acted: string[] = [];
    const push = (name: string) =>
      useToastStore.getState().push({
        title: name,
        action: { label: 'Do', onSelect: () => acted.push(name) },
        onClose: () => closed.push(name),
      });
    const a = push('a');
    useToastStore.getState().act(a);
    const b = push('b');
    useToastStore.getState().dismiss(b);
    useToastStore.getState().dismiss(b); // Twice is harmless.
    expect({ acted, closed }).toEqual({ acted: ['a'], closed: ['b'] });
  });

  it('closes the oldest toasts pushed out by newer ones', () => {
    const closed: number[] = [];
    for (let i = 0; i < TOAST.maxVisible + 2; i++) {
      useToastStore.getState().push({ title: `t${i}`, onClose: () => closed.push(i) });
    }
    expect(useToastStore.getState().toasts).toHaveLength(TOAST.maxVisible);
    expect(closed).toEqual([0, 1]);
  });
});

describe('withUndo', () => {
  it('commits when the toast closes, or undoes instead', async () => {
    const log: string[] = [];
    withUndo({
      title: 'Deleted',
      undo: () => log.push('undo 1'),
      commit: () => void log.push('commit 1'),
    });
    useToastStore.getState().dismiss(lastToast().id);
    withUndo({
      title: 'Deleted',
      undo: () => log.push('undo 2'),
      commit: () => void log.push('commit 2'),
    });
    clickUndo();
    expect(lastToast().title).toBe(UNDO_TEXT.restored);
    await commitPendingChanges();
    expect(log).toEqual(['commit 1', 'undo 2']);
  });

  it('puts things back and explains when the commit fails', async () => {
    const log: string[] = [];
    withUndo({
      title: 'Deleted',
      undo: () => log.push('undo'),
      commit: async () => {
        throw new Error('The database didn’t answer.');
      },
    });
    await commitPendingChanges();
    expect(log).toEqual(['undo']);
    expect(lastToast()).toMatchObject({ title: UNDO_TEXT.commitFailed, tone: 'danger' });
    expect(lastToast().body).toContain('The database didn’t answer.');
  });
});

describe('deleting assets with undo', () => {
  let repo: AssetRepository;
  const deleted: string[] = [];

  beforeEach(() => {
    deleted.length = 0;
    const kv = memoryKv();
    repo = createLocalAssetRepository(() => kv);
    setAssetRepository(repo);
    useAssetStore.setState({ assets: [], loaded: true });
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (init?.method === 'DELETE') deleted.push(url.split('?')[0]);
        return new Response(null, { status: 204 });
      }),
    );
  });

  async function add(...assets: NewAsset[]) {
    for (const a of assets) await useAssetStore.getState().addGenerated(a);
    return useAssetStore.getState().assets.map((a) => a.id);
  }

  it('hides at once, restores in place on Undo, and deletes nothing', async () => {
    const [a, b, c] = await add(
      image('p1/a.png', 'A'),
      image('p1/b.png', 'B'),
      image('p1/c.png', 'C'),
    );
    useAssetStore.getState().removeWithUndo([b], 'Asset deleted', 'B');
    expect(useAssetStore.getState().assets.map((x) => x.id)).toEqual([a, c]);
    clickUndo();
    expect(useAssetStore.getState().assets.map((x) => x.id)).toEqual([a, b, c]);
    await commitPendingChanges();
    expect((await repo.list()).assets).toHaveLength(3);
    expect(deleted).toEqual([]);
  });

  it('deletes the asset and its file when the window closes', async () => {
    const [a] = await add(image('p1/a.png', 'A'), image('p1/b.png', 'B'));
    useAssetStore.getState().removeWithUndo([a], 'Asset deleted');
    await commitPendingChanges();
    expect((await repo.list()).assets.map((x) => x.name)).toEqual(['B']);
    expect(deleted).toEqual(['/api/files/p1/a.png']);
  });

  it('keeps a shared file while another asset using it can still be undone', async () => {
    const [a, b] = await add(image('p1/shared.png', 'A'), image('p1/shared.png', 'B copy'));
    useAssetStore.getState().removeWithUndo([a], 'Asset deleted');
    useAssetStore.getState().removeWithUndo([b], 'Asset deleted');
    // The first delete commits while the second can still be undone: the file must stay.
    useToastStore.getState().dismiss(useToastStore.getState().toasts[0].id);
    await vi.waitFor(async () => expect((await repo.list()).assets).toHaveLength(1));
    expect(deleted).toEqual([]);
    clickUndo();
    expect(useAssetStore.getState().assets.map((x) => x.id)).toEqual([b]);
  });
});

describe('load errors', () => {
  it('records why the project list could not load, and clears it on a good retry', async () => {
    let fail = true;
    const repo = {
      list: async () => {
        if (fail) throw new Error('Couldn’t reach the server.');
        return { projects: [], skipped: 0 };
      },
    } as unknown as ProjectRepository;
    setProjectRepository(repo);
    useProjectStore.setState({ loaded: false, error: null, projects: [] });
    useProjectStore.getState().ensureLoaded();
    await vi.waitFor(() =>
      expect(useProjectStore.getState().error).toBe('Couldn’t reach the server.'),
    );
    expect(useProjectStore.getState().loaded).toBe(false);
    fail = false;
    await useProjectStore.getState().load();
    expect(useProjectStore.getState()).toMatchObject({ loaded: true, error: null });
  });
});

describe('layout presets with undo', () => {
  it('a restored preset comes back in place, as the default if it was', () => {
    const layout = {
      grid: {
        orientation: 'HORIZONTAL',
        width: 1000,
        height: 600,
        root: {
          type: 'branch',
          size: 600,
          data: [{ type: 'leaf', size: 1000, data: { id: 'a', views: ['generation'] } }],
        },
      },
      panels: {},
    } as never;
    useLayoutStore.setState({ userPresets: [], defaultPresetId: 'generate' });
    const s = useLayoutStore.getState();
    const first = s.addUserPreset('First', layout);
    const second = s.addUserPreset('Second', layout);
    useLayoutStore.getState().setDefaultPreset(first);
    const preset = useLayoutStore.getState().userPresets[0];
    useLayoutStore.getState().deleteUserPreset(first);
    expect(useLayoutStore.getState().defaultPresetId).toBe('generate');
    useLayoutStore.getState().restoreUserPreset(preset, 0, { default: true, active: false });
    const after = useLayoutStore.getState();
    expect(after.userPresets.map((p) => p.id)).toEqual([first, second]);
    expect(after.defaultPresetId).toBe(first);
    // Restoring twice doesn't duplicate it.
    after.restoreUserPreset(preset, 0, { default: true, active: false });
    expect(useLayoutStore.getState().userPresets).toHaveLength(2);
  });
});

describe('small-screen panel choice', () => {
  it('is remembered, and unknown stored panels fall back to the default', () => {
    expect(readPersistedUi({ compactPanel: 'preview' }).compactPanel).toBe('preview');
    expect(readPersistedUi({ compactPanel: 'timeline' }).compactPanel).toBe(COMPACT_DEFAULT_PANEL);
    expect(readPersistedUi(undefined).compactPanel).toBe(COMPACT_DEFAULT_PANEL);
  });
});

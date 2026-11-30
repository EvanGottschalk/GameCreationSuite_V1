'use client';

import { useEffect, useMemo } from 'react';
import { create } from 'zustand';
import {
  MANIFEST_SYNC_DELAY_MS,
  PLAY_CHANNEL,
  PLAY_ERRORS,
  playManifestApiRoute,
} from '@config/game_config';
import { useAssetStore } from '@/features/assets/assetStore';
import { useProjectAssets } from '@/features/assets/hooks';
import { buildManifest, type GameManifest } from '@/lib/game/manifest';
import type { Project } from '@/lib/schemas/project';

export type ManifestSyncState =
  { kind: 'syncing' } | { kind: 'ready'; revision: string } | { kind: 'failed'; error: string };

interface ManifestSyncStore {
  /** Project id → where its manifest stands. Not persisted. */
  byProject: Record<string, ManifestSyncState>;
  /** Projects whose manifest has been written at least once this session. */
  built: Record<string, true>;
  set: (projectId: string, state: ManifestSyncState) => void;
}

export const useManifestSyncStore = create<ManifestSyncStore>()((set) => ({
  byProject: {},
  built: {},
  set: (projectId, state) =>
    set((s) => ({
      byProject: { ...s.byProject, [projectId]: state },
      built: state.kind === 'ready' ? { ...s.built, [projectId]: true } : s.built,
    })),
}));

/** Writes a manifest to the server. Throws an Error whose message is safe to show. */
export async function putManifest(manifest: GameManifest): Promise<void> {
  let res: Response;
  try {
    res = await fetch(playManifestApiRoute(manifest.project.id), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(manifest),
    });
  } catch {
    throw new Error(PLAY_ERRORS.network);
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? PLAY_ERRORS.saveFailed);
  }
}

/** Tells running games (preview iframes and /play tabs) that the manifest changed. */
function announce(manifest: GameManifest) {
  if (typeof BroadcastChannel === 'undefined') return;
  const channel = new BroadcastChannel(PLAY_CHANNEL);
  channel.postMessage({ projectId: manifest.project.id, revision: manifest.revision });
  channel.close();
}

/**
 * Keeps the project's game manifest up to date: whenever its assets or UI profiles change, the new
 * manifest is written (after a short pause) and running games reload it. Mounted by the Workspace.
 */
export function useGameManifestSync(project: Project | null) {
  const loaded = useAssetStore((s) => s.loaded);
  const assets = useProjectAssets(project?.id ?? '');
  const manifest = useMemo(
    () => (project && loaded ? buildManifest(project, assets) : null),
    [project, assets, loaded],
  );
  const revision = manifest?.revision;

  useEffect(() => {
    if (!manifest) return;
    const { set, byProject } = useManifestSyncStore.getState();
    const current = byProject[manifest.project.id];
    if (current?.kind === 'ready' && current.revision === manifest.revision) return;
    if (current?.kind !== 'ready') set(manifest.project.id, { kind: 'syncing' });
    const timer = setTimeout(() => {
      putManifest(manifest)
        .then(() => {
          set(manifest.project.id, { kind: 'ready', revision: manifest.revision });
          announce(manifest);
        })
        .catch((error: Error) =>
          set(manifest.project.id, { kind: 'failed', error: error.message }),
        );
    }, MANIFEST_SYNC_DELAY_MS);
    return () => clearTimeout(timer);
    // The revision captures every change that matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revision]);
}

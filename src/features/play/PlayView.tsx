'use client';

import { RotateCw } from 'lucide-react';
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { GAME_TEXT, PLAY_CHANNEL, PLAY_PAGE_COLORS, playManifestRoute } from '@config/game_config';
import type { UiProfileId } from '@config/game_platform_config';
import { detectProfile, needsRotation, parsePlayParams } from '@/game/playParams';
import { loadTemplate } from '@/game/registry';
import type { PlayWindow, RunningGame } from '@/game/types';
import { gameManifestSchema, type GameManifest } from '@/lib/game/manifest';

type State =
  | { kind: 'loading' }
  | { kind: 'missing' }
  | { kind: 'unsupported' }
  | { kind: 'ready'; manifest: GameManifest };

// The window's size as "WxH", for the orientation check.
const subscribeResize = (onChange: () => void) => {
  window.addEventListener('resize', onChange);
  return () => window.removeEventListener('resize', onChange);
};
const viewportSnapshot = () => `${window.innerWidth}x${window.innerHeight}`;

async function fetchManifest(projectId: string): Promise<GameManifest | null> {
  try {
    const res = await fetch(playManifestRoute(projectId), { cache: 'no-store' });
    if (!res.ok) return null;
    const parsed = gameManifestSchema.safeParse(await res.json());
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/**
 * The running game at /play/<projectId>: loads the manifest, picks the UI profile (forced by the
 * Device Preview, else detected), keeps the HUD clear of safe areas, asks phones to rotate when the
 * orientation is locked, and reloads the manifest when the Workspace says it changed.
 * The root's data attributes (profile, state, assets) report what is running, for tests.
 */
export function PlayView({ projectId }: { projectId: string }) {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [profile, setProfile] = useState<UiProfileId | null>(null);
  const [safe, setSafe] = useState<CSSProperties>({});
  const [shown, setShown] = useState<string[] | null>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<RunningGame | null>(null);
  const revisionRef = useRef<string | null>(null);

  // Load the manifest and pick the profile.
  useEffect(() => {
    const params = parsePlayParams(window.location.search);
    const picked =
      params.profile ??
      detectProfile({
        coarsePointer: window.matchMedia('(pointer: coarse)').matches,
        canHover: window.matchMedia('(hover: hover)').matches,
      });
    void fetchManifest(projectId).then((manifest) => {
      setProfile(picked);
      if (!manifest) return setState({ kind: 'missing' });
      document.title = GAME_TEXT.pageTitle(manifest.project.name);
      const mobile = manifest.profiles.mobile;
      if (picked === 'mobile' && mobile.safeArea) {
        setSafe(
          params.safe
            ? {
                paddingTop: params.safe.top,
                paddingRight: params.safe.right,
                paddingBottom: params.safe.bottom,
                paddingLeft: params.safe.left,
              }
            : {
                paddingTop: 'env(safe-area-inset-top)',
                paddingRight: 'env(safe-area-inset-right)',
                paddingBottom: 'env(safe-area-inset-bottom)',
                paddingLeft: 'env(safe-area-inset-left)',
              },
        );
      }
      setState({ kind: 'ready', manifest });
    });
  }, [projectId]);

  // Phones: the locked orientation.
  const orientation =
    state.kind === 'ready' && profile === 'mobile'
      ? state.manifest.profiles.mobile.orientation
      : null;
  const viewport = useSyncExternalStore(subscribeResize, viewportSnapshot, () => '');
  const [vw, vh] = viewport.split('x').map(Number);
  const rotate = !!orientation && !!viewport && needsRotation(orientation, vw, vh);

  // Start the game once, then hand it newer manifests.
  useEffect(() => {
    if (state.kind !== 'ready' || !profile || !hostRef.current) return;
    if (gameRef.current) {
      if (revisionRef.current !== state.manifest.revision) {
        revisionRef.current = state.manifest.revision;
        gameRef.current.update(state.manifest);
      }
      return;
    }
    let cancelled = false;
    const host = hostRef.current;
    void loadTemplate(state.manifest.project.gameType).then((template) => {
      if (cancelled) return;
      if (!template) return setState({ kind: 'unsupported' });
      revisionRef.current = state.manifest.revision;
      const game = template.mount(host, {
        manifest: state.manifest,
        profile,
        onReady: ({ assets }) => setShown(assets),
      });
      gameRef.current = game;
      // The Device Preview captures store screenshots through this.
      (window as PlayWindow).gcsSnapshot = () => game.snapshot();
    });
    return () => {
      cancelled = true;
    };
  }, [state, profile]);

  useEffect(
    () => () => {
      gameRef.current?.destroy();
      gameRef.current = null;
    },
    [],
  );

  // Hot reload: the Workspace announces a new manifest.
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel(PLAY_CHANNEL);
    channel.onmessage = (e: MessageEvent<{ projectId?: string; revision?: string }>) => {
      if (e.data?.projectId !== projectId || e.data.revision === revisionRef.current) return;
      void fetchManifest(projectId).then((manifest) => {
        if (manifest) setState({ kind: 'ready', manifest });
      });
    };
    return () => channel.close();
  }, [projectId]);

  const message =
    state.kind === 'loading'
      ? GAME_TEXT.loading
      : state.kind === 'missing'
        ? GAME_TEXT.noManifest
        : state.kind === 'unsupported'
          ? GAME_TEXT.notSupported
          : null;

  return (
    <div
      className="fixed inset-0 overflow-hidden"
      style={{ ...safe, background: PLAY_PAGE_COLORS.background, color: PLAY_PAGE_COLORS.text }}
      data-play
      data-state={shown ? 'running' : state.kind}
      data-profile={profile ?? undefined}
      data-assets={shown?.join(',')}
      data-revision={state.kind === 'ready' ? state.manifest.revision : undefined}
    >
      <div ref={hostRef} className="size-full" />
      {message && (
        <p
          className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm"
          style={{ color: PLAY_PAGE_COLORS.muted }}
        >
          {message}
        </p>
      )}
      {rotate && orientation && (
        <div
          role="alert"
          className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-sm"
          style={{ background: PLAY_PAGE_COLORS.overlay }}
        >
          <RotateCw size={32} aria-hidden />
          {GAME_TEXT.rotate(GAME_TEXT.orientationWords[orientation])}
        </div>
      )}
    </div>
  );
}

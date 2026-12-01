import type { GameTemplateId } from '@config/game_config';
import type { GameTypeId, UiProfileId } from '@config/game_platform_config';
import type { GameManifest } from '@/lib/game/manifest';

// The contract between the /play page and a game template. Templates know nothing about the app:
// they get a manifest and a profile and draw into an element, so Phase 8 can bundle them alone.

export interface PlayEvents {
  /** The game started; `assets` are the manifest assets it is showing. */
  onReady?: (info: { assets: string[] }) => void;
  onScore?: (score: number) => void;
}

export interface MountOptions extends PlayEvents {
  manifest: GameManifest;
  /** Which UI profile to use; its settings are in `manifest.profiles`. */
  profile: UiProfileId;
}

export interface RunningGame {
  /** Shows a newer manifest (hot reload) without reloading the page. */
  update(manifest: GameManifest): void;
  /** The current frame at the game's logical size (store screenshots). */
  snapshot(): Promise<HTMLImageElement>;
  destroy(): void;
}

/** What the /play page offers its parent (the Device Preview), same origin only. */
export interface PlayWindow {
  gcsSnapshot?: () => Promise<HTMLImageElement>;
}

export interface GameTemplate {
  id: GameTemplateId;
  gameType: GameTypeId;
  mount(parent: HTMLElement, options: MountOptions): RunningGame;
}

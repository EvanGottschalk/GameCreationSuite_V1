import { PLAY_QUERY } from '@config/game_config';
import { UI_PROFILE_IDS, type UiProfileId } from '@config/game_platform_config';

// Reading the /play page's query and environment. Pure, so it's unit-tested.

export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface PlayParams {
  /** Forced by the Device Preview; otherwise detected. */
  profile: UiProfileId | null;
  /** Safe areas sent by the Device Preview (a preview iframe has no real notch). */
  safe: Insets | null;
}

export function parsePlayParams(search: string): PlayParams {
  const q = new URLSearchParams(search);
  const raw = q.get(PLAY_QUERY.profile);
  const profile = UI_PROFILE_IDS.find((p) => p === raw) ?? null;
  const parts = (q.get(PLAY_QUERY.safe) ?? '').split(',').map(Number);
  const safe =
    parts.length === 4 && parts.every((n) => Number.isFinite(n) && n >= 0 && n < 500)
      ? { top: parts[0], right: parts[1], bottom: parts[2], left: parts[3] }
      : null;
  return { profile, safe };
}

/** The query string for a preview iframe. */
export function playQuery(profile: UiProfileId, safe?: Insets): string {
  const q = new URLSearchParams({ [PLAY_QUERY.profile]: profile });
  if (safe) q.set(PLAY_QUERY.safe, [safe.top, safe.right, safe.bottom, safe.left].join(','));
  return q.toString();
}

/** Phones and tablets get the mobile profile: a coarse pointer without hover. */
export function detectProfile(env: { coarsePointer: boolean; canHover: boolean }): UiProfileId {
  return env.coarsePointer && !env.canHover ? 'mobile' : 'desktop';
}

/** True when the viewport doesn't match the locked orientation. */
export function needsRotation(
  orientation: 'portrait' | 'landscape',
  width: number,
  height: number,
): boolean {
  return orientation === 'portrait' ? width > height : height > width;
}

/** Rotates portrait insets for a phone held in landscape (notch on the left). */
export function rotateInsets(safe: Insets): Insets {
  return { top: safe.right, right: safe.bottom, bottom: safe.left, left: safe.top };
}

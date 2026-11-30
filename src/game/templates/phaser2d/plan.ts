import { GAME_ROLES, GAME_TUNING } from '@config/game_config';
import { assetsIn, type GameManifest, type ManifestAsset } from '@/lib/game/manifest';

// The starter 2D game's decisions, kept apart from Phaser so they're unit-tested: which asset plays
// which role, how big things are, and where they spawn.

export interface Roles {
  /** The best Character (generated first, then newest). */
  player: ManifestAsset | null;
  /** The best Setting. */
  background: ManifestAsset | null;
  /** Items, one per collectible slot (repeated if there are fewer). */
  collectibles: ManifestAsset[];
  /** Objects, one per obstacle slot (repeated if there are fewer). */
  obstacles: ManifestAsset[];
}

const fill = (list: ManifestAsset[], count: number) =>
  list.length ? Array.from({ length: count }, (_, i) => list[i % list.length]) : [];

export function pickRoles(manifest: GameManifest): Roles {
  return {
    player: assetsIn(manifest, GAME_ROLES.player)[0] ?? null,
    background: assetsIn(manifest, GAME_ROLES.background)[0] ?? null,
    collectibles: fill(assetsIn(manifest, GAME_ROLES.collectible), GAME_TUNING.collectibles),
    obstacles: fill(assetsIn(manifest, GAME_ROLES.obstacle), GAME_TUNING.obstacles),
  };
}

/** Every asset the game shows (for the page's "ready" report). */
export function shownAssets(roles: Roles): string[] {
  const all = [roles.player, roles.background, ...roles.collectibles, ...roles.obstacles];
  return [...new Set(all.flatMap((a) => (a ? [a.id] : [])))];
}

/** Scale that makes a `w`×`h` image fit a `size`×`size` box. */
export function fitScale(w: number, h: number, size: number): number {
  return size / Math.max(w, h, 1);
}

/** Scale that makes a `w`×`h` image cover a `W`×`H` area. */
export function coverScale(w: number, h: number, W: number, H: number): number {
  return Math.max(W / Math.max(w, 1), H / Math.max(h, 1));
}

export interface Point {
  x: number;
  y: number;
}

/**
 * `count` points inside the area (kept `margin` from its edges), each at least `gap` from the
 * others and from `avoid`. Gives up on the gap after a few tries, so it always returns `count`.
 */
export function spawnPoints(
  count: number,
  area: { width: number; height: number; margin: number },
  avoid: Point[],
  gap: number,
  random: () => number = Math.random,
): Point[] {
  const points: Point[] = [];
  const taken = [...avoid];
  for (let i = 0; i < count; i++) {
    let best: Point | null = null;
    for (let attempt = 0; attempt < 30; attempt++) {
      const p = {
        x: area.margin + random() * Math.max(0, area.width - area.margin * 2),
        y: area.margin + random() * Math.max(0, area.height - area.margin * 2),
      };
      best = p;
      if (taken.every((t) => Math.hypot(t.x - p.x, t.y - p.y) >= gap)) break;
    }
    points.push(best!);
    taken.push(best!);
  }
  return points;
}

/** A velocity toward `target` at `speed`, or zero when within `arrive`. */
export function steer(from: Point, target: Point, speed: number, arrive: number): Point {
  const dx = target.x - from.x;
  const dy = target.y - from.y;
  const d = Math.hypot(dx, dy);
  if (d <= arrive) return { x: 0, y: 0 };
  return { x: (dx / d) * speed, y: (dy / d) * speed };
}

/** Joystick: a knob offset (clamped to `radius`) becomes a velocity up to `speed`. */
export function joystickVelocity(dx: number, dy: number, radius: number, speed: number): Point {
  const d = Math.hypot(dx, dy);
  if (d === 0) return { x: 0, y: 0 };
  const strength = Math.min(d, radius) / radius;
  return { x: (dx / d) * speed * strength, y: (dy / d) * speed * strength };
}

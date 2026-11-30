import { GAME_TEMPLATE_FOR_TYPE, type GameTemplateId } from '@config/game_config';
import type { GameTypeId } from '@config/game_platform_config';
import type { GameTemplate } from './types';

// Every game template, loaded on demand (engines are large and browser-only). A 3D template is
// added here and in GAME_TEMPLATE_FOR_TYPE; the /play page and the Device Preview don't change.
const TEMPLATES: Record<GameTemplateId, () => Promise<GameTemplate>> = {
  phaser2d: () => import('./templates/phaser2d').then((m) => m.phaser2dTemplate),
};

/** The template id for a game type, or null if none is built yet. */
export function templateIdFor(gameType: GameTypeId): GameTemplateId | null {
  return GAME_TEMPLATE_FOR_TYPE[gameType] ?? null;
}

/** Loads the template for a game type, or null if none is built yet. */
export async function loadTemplate(gameType: GameTypeId): Promise<GameTemplate | null> {
  const id = templateIdFor(gameType);
  return id ? TEMPLATES[id]() : null;
}

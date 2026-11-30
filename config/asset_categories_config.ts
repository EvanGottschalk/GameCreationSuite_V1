// Asset categories. Each has a description written for the AI that explains what the category
// means and how to treat it in a generation. Projects can override these descriptions and add
// their own categories (Project Settings → Categories).
// Used by src/features/projects/* now, and by the Generation panel and Prompt Builder (Phase 6).

export interface BuiltInCategory {
  id: string;
  label: string;
  summary: string; // Short human description shown in the UI
  aiDescription: string; // Sent to the model with every generation in this category
}

export const BUILT_IN_CATEGORIES: BuiltInCategory[] = [
  {
    id: 'character',
    label: 'Character',
    summary: 'The player, NPCs, and enemies.',
    aiDescription:
      'A Character is a being in the game: the player character, a non-player character, or an enemy. Keep its identity consistent across images: the same face, body shape, proportions, outfit, colors, and distinguishing marks. Show the full figure on a plain or transparent background unless asked otherwise, posed so it is clearly readable at game size.',
  },
  {
    id: 'item',
    label: 'Item',
    summary: 'Things a player may collect, hold, or wear.',
    aiDescription:
      'An Item is something a player can collect, hold, or wear: weapons, tools, consumables, pickups, clothing, and accessories. Show the single item centered and isolated on a plain or transparent background, at a scale and angle that reads clearly as a game icon or in-hand sprite.',
  },
  {
    id: 'object',
    label: 'Object',
    summary: 'Things that exist in the game world.',
    aiDescription:
      'An Object is a thing that exists in the game world but is not carried by the player: props, furniture, vehicles, obstacles, doors, plants, and terrain pieces. Show it isolated on a plain or transparent background, with perspective and lighting that match the game’s settings so it can be placed into a scene.',
  },
  {
    id: 'setting',
    label: 'Setting',
    summary: 'Areas within the game, or the whole game world.',
    aiDescription:
      'A Setting is a place: an area within the game or the whole game world. It defines mood, palette, lighting, architecture, and climate. When a Setting is given as context for another asset, match that asset’s style to it. When generating the Setting itself, produce a wide scene usable as a backdrop or background, without characters in the foreground.',
  },
];

// The category new projects use by default (Project Settings → Generation).
export const DEFAULT_CATEGORY_ID = 'character';

// Ids of categories a project adds start with this.
export const CUSTOM_CATEGORY_ID_PREFIX = 'custom-';

// Length limits for custom categories and description overrides.
export const CATEGORY_LIMITS = {
  labelMax: 32,
  summaryMax: 120,
  aiDescriptionMax: 1200,
};

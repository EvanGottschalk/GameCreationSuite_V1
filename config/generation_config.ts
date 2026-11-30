// Asset generation settings. Phase 4 adds the output types (used by Settings → AI providers for
// default models). Phase 6 adds the prompt templates and the Generation panel's values here.

// What a generation produces. Unavailable types show in pickers, disabled and marked
// COMING_SOON_LABEL (config/game_platform_config.ts).
export const OUTPUT_TYPE_IDS = ['image', 'video_loop', 'sprite_sheet', 'rig_animation'] as const;
export type OutputTypeId = (typeof OUTPUT_TYPE_IDS)[number];

export interface OutputType {
  id: OutputTypeId;
  label: string;
  available: boolean;
}

export const OUTPUT_TYPES: OutputType[] = [
  { id: 'image', label: 'Image', available: true },
  { id: 'video_loop', label: 'Video loop', available: true },
  { id: 'sprite_sheet', label: 'Sprite sheet', available: false },
  { id: 'rig_animation', label: 'Skeletal animation', available: false },
];

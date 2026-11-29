import { FolderKanban, LayoutPanelLeft, SlidersHorizontal, type LucideIcon } from 'lucide-react';
import type { NavIconKey } from '@config/routes_config';

/** Maps the icon keys in config/routes_config.ts to icon components. */
export const NAV_ICONS: Record<NavIconKey, LucideIcon> = {
  workspace: LayoutPanelLeft,
  projects: FolderKanban,
  settings: SlidersHorizontal,
};

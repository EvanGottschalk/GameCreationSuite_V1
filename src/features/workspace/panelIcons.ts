import {
  BookOpenText,
  Images,
  LayoutGrid,
  MonitorSmartphone,
  ScanEye,
  SlidersVertical,
  Sparkles,
  type LucideIcon,
} from 'lucide-react';
import type { PanelIconKey } from '@config/panel_config';

/** Maps the icon keys in config/panel_config.ts to icon components. */
export const PANEL_ICONS: Record<PanelIconKey, LucideIcon> = {
  referenceBoard: Images,
  generation: Sparkles,
  assetLibrary: LayoutGrid,
  preview: ScanEye,
  inspector: SlidersVertical,
  categoryGuide: BookOpenText,
  devicePreview: MonitorSmartphone,
};

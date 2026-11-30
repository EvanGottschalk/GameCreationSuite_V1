import { useCallback, type FunctionComponent } from 'react';
import type { IDockviewPanelProps } from 'dockview-react';
import { type PanelId, type PresetStep } from '@config/panel_config';
import { AssetLibraryPanel } from '@/features/assets/panels/AssetLibraryPanel';
import { CategoryGuidePanel } from '@/features/assets/panels/CategoryGuidePanel';
import { InspectorPanel } from '@/features/assets/panels/InspectorPanel';
import { PreviewPanel } from '@/features/assets/panels/PreviewPanel';
import { ReferenceBoardPanel } from '@/features/assets/panels/ReferenceBoardPanel';
import { GenerationPanel } from '@/features/generation/GenerationPanel';
import { PanelPlaceholder } from './panels/PanelPlaceholder';

type PanelProps = IDockviewPanelProps<NonNullable<PresetStep['params']>>;
type PanelComponent = FunctionComponent<PanelProps>;

/** A placeholder for a panel whose content arrives in a later phase. */
function placeholderFor(id: PanelId): PanelComponent {
  function Placeholder({ params }: PanelProps) {
    return <PanelPlaceholder id={id} params={params} />;
  }
  Placeholder.displayName = `${id}Panel`;
  return Placeholder;
}

/** The Generation panel. A preset's `mode` is applied once, then removed from the panel's params. */
function GenerationPanelView({ params, api }: PanelProps) {
  const clearMode = useCallback(() => api.updateParameters({ mode: undefined }), [api]);
  return <GenerationPanel params={params} clearMode={clearMode} />;
}

/**
 * Maps each panel type id (config/panel_config.ts) to the component dockview renders for it.
 * Titles, icons, and sizes come from PANELS in config; this only supplies the components.
 * Panels read the open project from WorkspaceProjectContext.
 */
export const PANEL_COMPONENTS: Record<PanelId, PanelComponent> = {
  referenceBoard: ReferenceBoardPanel,
  generation: GenerationPanelView,
  assetLibrary: AssetLibraryPanel,
  preview: PreviewPanel,
  inspector: InspectorPanel,
  categoryGuide: CategoryGuidePanel,
  devicePreview: placeholderFor('devicePreview'),
};

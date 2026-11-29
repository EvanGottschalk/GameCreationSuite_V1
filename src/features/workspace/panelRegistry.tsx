import type { FunctionComponent } from 'react';
import type { IDockviewPanelProps } from 'dockview-react';
import { PANEL_IDS, type PanelId, type PresetStep } from '@config/panel_config';
import { PanelPlaceholder } from './panels/PanelPlaceholder';

type PanelComponent = FunctionComponent<IDockviewPanelProps<NonNullable<PresetStep['params']>>>;

/** A placeholder component for one panel type. Replaced panel by panel in later phases. */
function placeholderFor(id: PanelId): PanelComponent {
  function Placeholder({ params }: IDockviewPanelProps<NonNullable<PresetStep['params']>>) {
    return <PanelPlaceholder id={id} params={params} />;
  }
  Placeholder.displayName = `${id}Panel`;
  return Placeholder;
}

/**
 * Maps each panel type id (config/panel_config.ts) to the component dockview renders for it.
 * Titles, icons, and sizes come from PANELS in config; this only supplies the components.
 */
export const PANEL_COMPONENTS: Record<PanelId, PanelComponent> = Object.fromEntries(
  PANEL_IDS.map((id) => [id, placeholderFor(id)]),
) as Record<PanelId, PanelComponent>;

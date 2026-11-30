import { GENERATION_MODE_TEXT, PANELS, WORKSPACE_TEXT, type PanelId } from '@config/panel_config';
import type { PresetStep } from '@config/panel_config';
import { PANEL_ICONS } from '../panelIcons';

export interface PanelPlaceholderProps {
  id: PanelId;
  params?: PresetStep['params'];
}

/** Stand-in body for a panel whose real content is built in a later phase. */
export function PanelPlaceholder({ id, params }: PanelPlaceholderProps) {
  const meta = PANELS[id];
  const Icon = PANEL_ICONS[meta.icon];
  return (
    <div className="flex h-full flex-col overflow-auto bg-surface p-5" data-panel={id}>
      <div className="flex max-w-xs flex-col gap-3">
        <div className="flex size-9 items-center justify-center rounded-tile border border-line bg-surface-raised text-accent">
          <Icon size={17} aria-hidden />
        </div>
        <p className="text-sm leading-relaxed text-fg-muted">{meta.purpose}</p>
        {id === 'generation' && (
          <p className="text-sm text-fg">{GENERATION_MODE_TEXT[params?.mode ?? 'game']}</p>
        )}
        <p className="text-xs text-fg-faint">
          {WORKSPACE_TEXT.placeholderNote}
          {meta.arrives && `. ${meta.arrives}.`}
        </p>
      </div>
    </div>
  );
}

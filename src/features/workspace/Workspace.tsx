'use client';

import { DockviewReact } from 'dockview-react';
import 'dockview-react/dist/styles/dockview.css';
import { PanelsTopLeft } from 'lucide-react';
import { createContext, useContext, useEffect, useState } from 'react';
import { DOCK_THEME, TAB_CONTEXT_MENU, WORKSPACE_TEXT } from '@config/panel_config';
import { SECTION_TEXT } from '@config/ui_config';
import { SectionHeader } from '@/components/shell/SectionHeader';
import { EmptyState } from '@/components/shell/EmptyState';
import { Button } from '@/components/ui/Button';
import { useLayoutStore } from './layoutStore';
import { PANEL_COMPONENTS } from './panelRegistry';
import { PresetDialogs, type PresetDialog } from './PresetDialogs';
import { useDockController, type DockController } from './useDockController';
import { WorkspaceToolbar } from './WorkspaceToolbar';

// Lets dockview-rendered parts (the watermark) reach the controller.
const DockContext = createContext<DockController | null>(null);

/** Shown by dockview when every panel is closed. */
function DockWatermark() {
  const dock = useContext(DockContext);
  return (
    <div className="flex h-full bg-bg">
      <EmptyState
        icon={<PanelsTopLeft size={20} aria-hidden />}
        title={WORKSPACE_TEXT.emptyTitle}
        body={WORKSPACE_TEXT.emptyBody}
        actions={
          <Button variant="primary" onClick={() => dock?.resetLayout()}>
            {WORKSPACE_TEXT.emptyAction}
          </Button>
        }
      />
    </div>
  );
}

const tabContextMenu = () => TAB_CONTEXT_MENU;

/** The Workspace section: toolbar with Layout and Window menus, and the docking panel area. */
export function Workspace() {
  const hydrated = useLayoutStore((s) => s.hydrated);
  const dock = useDockController();
  const [dialog, setDialog] = useState<PresetDialog>(null);

  useEffect(() => {
    void useLayoutStore.persist.rehydrate();
  }, []);

  return (
    <DockContext.Provider value={dock}>
      <SectionHeader
        title={SECTION_TEXT.workspace.title}
        actions={hydrated ? <WorkspaceToolbar dock={dock} openDialog={setDialog} /> : null}
      />
      <div className="relative min-h-0 flex-1 bg-bg">
        {hydrated && (
          <DockviewReact
            components={PANEL_COMPONENTS}
            watermarkComponent={DockWatermark}
            onReady={dock.onReady}
            theme={DOCK_THEME}
            getTabContextMenuItems={tabContextMenu}
          />
        )}
      </div>
      <PresetDialogs dialog={dialog} onClose={() => setDialog(null)} dock={dock} />
    </DockContext.Provider>
  );
}

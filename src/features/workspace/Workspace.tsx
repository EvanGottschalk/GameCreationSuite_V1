'use client';

import { DockviewReact } from 'dockview-react';
import 'dockview-react/dist/styles/dockview.css';
import { PanelsTopLeft } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createContext, useContext, useEffect, useState } from 'react';
import { DOCK_THEME, TAB_CONTEXT_MENU, WORKSPACE_TEXT } from '@config/panel_config';
import { PROJECT_QUERY_PARAM, projectRoutes } from '@config/routes_config';
import { SECTION_TEXT } from '@config/ui_config';
import { SectionHeader } from '@/components/shell/SectionHeader';
import { EmptyState } from '@/components/shell/EmptyState';
import { Button } from '@/components/ui/Button';
import { WorkspaceEmpty } from '@/app/workspace/WorkspaceEmpty';
import { CreateProjectDialog } from '@/features/projects/CreateProjectDialog';
import { useProjectStore } from '@/features/projects/projectStore';
import { useAssetStore } from '@/features/assets/assetStore';
import { useGenerationPoller } from '@/features/generation/hooks';
import { useGameManifestSync } from '@/features/play/manifestSync';
import { useLayoutStore } from './layoutStore';
import { WorkspaceProjectContext } from './WorkspaceProjectContext';
import { PANEL_COMPONENTS } from './panelRegistry';
import { PresetDialogs, type PresetDialog } from './PresetDialogs';
import { ProjectSwitcher } from './ProjectSwitcher';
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

/**
 * Which project the Workspace shows: the `?project=` link if present, else the last one opened.
 * Returns the project, or why there isn't one.
 */
function useWorkspaceProject() {
  const router = useRouter();
  const params = useSearchParams();
  const linkedId = params.get(PROJECT_QUERY_PARAM);
  const loaded = useProjectStore((s) => s.loaded);
  const activeId = useProjectStore((s) => s.activeProjectId);
  const wantedId = linkedId ?? activeId;
  const project = useProjectStore((s) => s.projects.find((p) => p.id === wantedId));

  useEffect(() => {
    void useProjectStore.getState().load();
    void useAssetStore.getState().load();
  }, []);

  useEffect(() => {
    if (!project) return;
    if (project.id !== activeId) useProjectStore.getState().setActive(project.id);
    // Put the project in the address so the page can be bookmarked or shared.
    if (!linkedId) router.replace(projectRoutes.workspace(project.id));
  }, [project, activeId, linkedId, router]);

  if (!loaded) return { status: 'loading' as const };
  if (project) return { status: 'ready' as const, project };
  return { status: linkedId ? ('missing' as const) : ('none' as const) };
}

/** The Workspace section: project switcher, Layout and Window menus, and the docking panel area. */
export function Workspace() {
  const hydrated = useLayoutStore((s) => s.hydrated);
  const dock = useDockController();
  const current = useWorkspaceProject();
  const [dialog, setDialog] = useState<PresetDialog>(null);
  const [creating, setCreating] = useState(false);
  // Generations keep running (and are checked) whichever panels are open.
  useGenerationPoller();
  // The project's game follows its assets (Device Preview and /play).
  useGameManifestSync(current.status === 'ready' ? current.project : null);

  useEffect(() => {
    void useLayoutStore.persist.rehydrate();
  }, []);

  const ready = current.status === 'ready' && hydrated;

  return (
    <DockContext.Provider value={dock}>
      <SectionHeader
        title={SECTION_TEXT.workspace.title}
        leading={current.status === 'ready' ? <ProjectSwitcher project={current.project} /> : null}
        actions={ready ? <WorkspaceToolbar dock={dock} openDialog={setDialog} /> : null}
      />
      {(current.status === 'none' || current.status === 'missing') && (
        <WorkspaceEmpty reason={current.status} onNewProject={() => setCreating(true)} />
      )}
      {ready && (
        <WorkspaceProjectContext.Provider value={current.project}>
          <div className="relative min-h-0 flex-1 bg-bg">
            <DockviewReact
              components={PANEL_COMPONENTS}
              watermarkComponent={DockWatermark}
              onReady={dock.onReady}
              theme={DOCK_THEME}
              getTabContextMenuItems={tabContextMenu}
            />
          </div>
        </WorkspaceProjectContext.Provider>
      )}
      <PresetDialogs dialog={dialog} onClose={() => setDialog(null)} dock={dock} />
      <CreateProjectDialog open={creating} onClose={() => setCreating(false)} />
    </DockContext.Provider>
  );
}

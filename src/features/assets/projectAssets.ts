import { PROJECT_TOAST_TEXT } from '@config/projects_config';
import { useProjectStore } from '@/features/projects/projectStore';
import { withUndo } from '@/lib/undo';
import type { Project } from '@/lib/schemas/project';
import { loadGenerations, useGenerationStore } from '@/features/generation/generationStore';
import { useAssetStore } from './assetStore';

// Project actions that also touch assets. The Projects UI calls these instead of the project
// store directly, so deleting or duplicating a project keeps assets and files in step.

/** Duplicates a project with its assets (files are shared) and points the copy's cover at its copy. */
export async function duplicateProjectWithAssets(id: string, name: string): Promise<Project> {
  await useAssetStore.getState().load();
  const copy = await useProjectStore.getState().duplicate(id, name);
  const idMap = await useAssetStore.getState().copyProjectAssets(id, copy.id);
  if (!copy.coverAssetId) return copy;
  return useProjectStore
    .getState()
    .update(copy.id, { coverAssetId: idMap.get(copy.coverAssetId) ?? null });
}

/**
 * Deletes a project, its assets, its generation thread (and unsaved results), and any files no
 * other project still uses.
 */
export async function deleteProjectWithAssets(id: string): Promise<void> {
  // First, so it's sent even if this starts as the page closes: the server deletes the project's
  // assets and unused files with it. The rest tidies this page's caches and the thread's files.
  await useProjectStore.getState().remove(id);
  await Promise.all([useAssetStore.getState().load(), loadGenerations()]);
  await useAssetStore.getState().removeProjectAssets(id);
  await useGenerationStore.getState().removeProject(id);
}

/**
 * Deletes a project with an Undo toast: it leaves the list now, and is deleted (with its assets,
 * thread, and files) when the toast closes, unless the user chooses Undo.
 */
export function deleteProjectWithUndo(project: Project) {
  const index = useProjectStore.getState().projects.findIndex((p) => p.id === project.id);
  if (index === -1) return;
  const without = (projects: Project[]) => projects.filter((p) => p.id !== project.id);
  useProjectStore.setState((s) => ({ projects: without(s.projects) }));
  withUndo({
    title: PROJECT_TOAST_TEXT.deleted,
    body: project.name,
    undo: () =>
      useProjectStore.setState((s) => {
        const projects = without(s.projects);
        projects.splice(Math.min(index, projects.length), 0, project);
        return { projects };
      }),
    commit: () => deleteProjectWithAssets(project.id),
  });
}

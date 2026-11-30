import { useProjectStore } from '@/features/projects/projectStore';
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
  await Promise.all([useAssetStore.getState().load(), loadGenerations()]);
  await useProjectStore.getState().remove(id);
  await useAssetStore.getState().removeProjectAssets(id);
  await useGenerationStore.getState().removeProject(id);
}

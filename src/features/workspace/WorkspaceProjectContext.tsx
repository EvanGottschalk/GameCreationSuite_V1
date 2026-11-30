'use client';

import { createContext, useContext } from 'react';
import type { Project } from '@/lib/schemas/project';

/**
 * The project open in the Workspace. Provided around the dock, so every panel (dockview renders
 * them through portals, which keep React context) knows which project it shows.
 */
export const WorkspaceProjectContext = createContext<Project | null>(null);

export function useWorkspaceProject(): Project {
  const project = useContext(WorkspaceProjectContext);
  if (!project) throw new Error('Panels must render inside the Workspace');
  return project;
}

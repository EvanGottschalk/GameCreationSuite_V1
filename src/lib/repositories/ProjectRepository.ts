import type { NewProject, Project, ProjectPatch } from '@/lib/schemas/project';

/**
 * Where projects are stored. The UI only talks to this interface, so the localStorage version
 * (Phases 3–8) can be swapped for the API/database version in Phase 9 without UI changes.
 * Every method is async for that reason.
 */
export interface ProjectRepository {
  /** All projects, including archived ones. `skipped` counts stored entries that were unreadable. */
  list(): Promise<{ projects: Project[]; skipped: number }>;
  get(id: string): Promise<Project | null>;
  create(input: NewProject): Promise<Project>;
  /** Applies `patch` and bumps `updatedAt`. Throws if the project doesn't exist. */
  update(id: string, patch: ProjectPatch): Promise<Project>;
  /** Copies a project (settings included) under `name`. */
  duplicate(id: string, name: string): Promise<Project>;
  remove(id: string): Promise<void>;
}

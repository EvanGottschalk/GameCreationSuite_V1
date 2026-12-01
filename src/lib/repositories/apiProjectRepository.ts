import { duplicateProjectRoute, projectRoute, PROJECTS_ROUTE } from '@config/data_config';
import { apiJson } from '@/lib/data/apiClient';
import { ensureLocalImport } from '@/lib/data/localImport';
import type { Project } from '@/lib/schemas/project';
import type { ProjectRepository } from './ProjectRepository';

/**
 * Projects in the database through /api/projects (Phase 9). Before the first read, this browser's
 * old localStorage projects are moved in once (ensureLocalImport).
 */
export function createApiProjectRepository(): ProjectRepository {
  return {
    async list() {
      await ensureLocalImport();
      return apiJson<{ projects: Project[]; skipped: number }>(PROJECTS_ROUTE);
    },
    async get(id) {
      try {
        return await apiJson<Project>(projectRoute(id));
      } catch (error) {
        if ((error as { status?: number }).status === 404) return null;
        throw error;
      }
    },
    create: (input) => apiJson<Project>(PROJECTS_ROUTE, { method: 'POST', json: input }),
    update: (id, patch) => apiJson<Project>(projectRoute(id), { method: 'PATCH', json: patch }),
    duplicate: (id, name) =>
      apiJson<Project>(duplicateProjectRoute(id), { method: 'POST', json: { name } }),
    remove: (id) => apiJson<void>(projectRoute(id), { method: 'DELETE' }),
  };
}

/** The repository the app uses. */
export const projectRepository: ProjectRepository = createApiProjectRepository();

import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { DATA_ERRORS } from '@config/data_config';
import { ACTIVE_PROJECT_STORAGE_KEY, PROJECT_TOAST_TEXT } from '@config/projects_config';
import type { ProjectRepository } from '@/lib/repositories/ProjectRepository';
import { projectRepository } from '@/lib/repositories/apiProjectRepository';
import type { NewProject, Project, ProjectPatch } from '@/lib/schemas/project';
import { toast } from '@/stores/toastStore';

interface ProjectState {
  projects: Project[];
  /** True once the list has been read from the repository. */
  loaded: boolean;
  /** Last project opened in the Workspace (persisted). */
  activeProjectId: string | null;

  /** Why the last load failed (shown with a Try again button), or null. */
  error: string | null;

  /** Reads the list (once; later calls are no-ops unless `force`). Rejects if it can't. */
  load: (force?: boolean) => Promise<void>;
  /** `load` for pages: never rejects; a failure shows through `error`. */
  ensureLoaded: (force?: boolean) => void;
  create: (input: NewProject) => Promise<Project>;
  update: (id: string, patch: ProjectPatch) => Promise<Project>;
  duplicate: (id: string, name: string) => Promise<Project>;
  remove: (id: string) => Promise<void>;
  setActive: (id: string | null) => void;
}

let repository: ProjectRepository = projectRepository;
/** Swaps the repository (unit tests use the localStorage one with an in-memory store). */
export function setProjectRepository(next: ProjectRepository) {
  repository = next;
}

let loading: Promise<void> | null = null;

const replace = (projects: Project[], next: Project) =>
  projects.map((p) => (p.id === next.id ? next : p));

/**
 * The project list cache plus the active project. Every change goes through the repository
 * first, then updates the cache, so the UI never shows data that wasn't saved.
 */
export const useProjectStore = create<ProjectState>()(
  persist(
    (set, get) => ({
      projects: [],
      loaded: false,
      error: null,
      activeProjectId: null,

      load: (force = false) => {
        if (get().loaded && !force) return Promise.resolve();
        loading ??= (async () => {
          let list: Awaited<ReturnType<ProjectRepository['list']>>;
          try {
            // Read the saved active project before any `set`: persist writes on every change,
            // so an earlier one would overwrite it with the default (null).
            await useProjectStore.persist.rehydrate();
            if (get().error) set({ error: null });
            list = await repository.list();
          } catch (error) {
            set({ error: (error as Error).message || DATA_ERRORS.unavailable });
            throw error;
          }
          const { projects, skipped } = list;
          set({ projects, loaded: true });
          if (skipped > 0) {
            toast({
              title: PROJECT_TOAST_TEXT.loadFailed,
              body: PROJECT_TOAST_TEXT.loadFailedBody,
              tone: 'danger',
            });
          }
        })().finally(() => {
          loading = null;
        });
        return loading;
      },

      ensureLoaded: (force = false) => {
        get()
          .load(force)
          .catch(() => undefined);
      },

      create: async (input) => {
        const project = await repository.create(input);
        set((s) => ({ projects: [...s.projects, project] }));
        return project;
      },

      update: async (id, patch) => {
        const project = await repository.update(id, patch);
        set((s) => ({ projects: replace(s.projects, project) }));
        return project;
      },

      duplicate: async (id, name) => {
        const project = await repository.duplicate(id, name);
        set((s) => ({ projects: [...s.projects, project] }));
        return project;
      },

      remove: async (id) => {
        await repository.remove(id);
        set((s) => ({
          projects: s.projects.filter((p) => p.id !== id),
          activeProjectId: s.activeProjectId === id ? null : s.activeProjectId,
        }));
      },

      setActive: (id) => set({ activeProjectId: id }),
    }),
    {
      name: ACTIVE_PROJECT_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: ({ activeProjectId }) => ({ activeProjectId }),
      skipHydration: true,
    },
  ),
);

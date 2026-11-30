import { PROJECTS_STORAGE_KEY, PROJECTS_STORAGE_VERSION } from '@config/projects_config';
import {
  defaultProjectSettings,
  newProjectSchema,
  normalizeTags,
  projectSchema,
  type Project,
} from '@/lib/schemas/project';
import type { ProjectRepository } from './ProjectRepository';

interface StoredProjects {
  version: number;
  projects: unknown[];
}

/** Minimal storage surface, so tests can pass an in-memory stand-in for localStorage. */
export type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

/**
 * Projects stored as one JSON document in localStorage. Each stored project is validated on read;
 * unreadable ones are skipped (and counted) rather than breaking the whole list.
 */
export function createLocalProjectRepository(
  storage: () => KeyValueStorage = () => localStorage,
  now: () => Date = () => new Date(),
  newId: () => string = () => crypto.randomUUID(),
): ProjectRepository {
  // Stored entries that failed validation. They are written back untouched, never dropped.
  let unreadable: unknown[] = [];

  function readAll(): { projects: Project[]; skipped: number } {
    unreadable = [];
    const raw = storage().getItem(PROJECTS_STORAGE_KEY);
    if (!raw) return { projects: [], skipped: 0 };
    let parsed: StoredProjects;
    try {
      parsed = JSON.parse(raw) as StoredProjects;
    } catch {
      unreadable = [raw];
      return { projects: [], skipped: 1 };
    }
    const items = Array.isArray(parsed?.projects) ? parsed.projects : [parsed];
    if (parsed?.version !== PROJECTS_STORAGE_VERSION) {
      unreadable = items;
      return { projects: [], skipped: items.length };
    }
    const projects: Project[] = [];
    for (const item of items) {
      const result = projectSchema.safeParse(item);
      if (result.success) projects.push(result.data);
      else unreadable.push(item);
    }
    return { projects, skipped: unreadable.length };
  }

  function writeAll(projects: Project[]) {
    const doc: StoredProjects = {
      version: PROJECTS_STORAGE_VERSION,
      projects: [...projects, ...unreadable],
    };
    storage().setItem(PROJECTS_STORAGE_KEY, JSON.stringify(doc));
  }

  function mustFind(projects: Project[], id: string): number {
    const index = projects.findIndex((p) => p.id === id);
    if (index < 0) throw new Error(`Project ${id} not found`);
    return index;
  }

  return {
    async list() {
      return readAll();
    },

    async get(id) {
      return readAll().projects.find((p) => p.id === id) ?? null;
    },

    async create(input) {
      const data = newProjectSchema.parse({ ...input, tags: normalizeTags(input.tags) });
      const stamp = now().toISOString();
      const project: Project = {
        ...data,
        id: newId(),
        coverAssetId: null,
        settings: defaultProjectSettings(),
        archived: false,
        createdAt: stamp,
        updatedAt: stamp,
      };
      const { projects } = readAll();
      writeAll([...projects, project]);
      return project;
    },

    async update(id, patch) {
      const { projects } = readAll();
      const index = mustFind(projects, id);
      const next = projectSchema.parse({
        ...projects[index],
        ...patch,
        ...(patch.tags ? { tags: normalizeTags(patch.tags) } : {}),
        updatedAt: now().toISOString(),
      });
      projects[index] = next;
      writeAll(projects);
      return next;
    },

    async duplicate(id, name) {
      const { projects } = readAll();
      const source = projects[mustFind(projects, id)];
      const stamp = now().toISOString();
      const copy = projectSchema.parse({
        ...structuredClone(source),
        id: newId(),
        name,
        archived: false,
        createdAt: stamp,
        updatedAt: stamp,
      });
      writeAll([...projects, copy]);
      return copy;
    },

    async remove(id) {
      const { projects } = readAll();
      writeAll(projects.filter((p) => p.id !== id));
    },
  };
}

/** The repository the app uses today. */
export const projectRepository: ProjectRepository = createLocalProjectRepository();

import type { Prisma, PrismaClient } from '@/generated/prisma/client';
import type { ProjectRepository } from '@/lib/repositories/ProjectRepository';
import {
  defaultProjectSettings,
  newProjectSchema,
  normalizeTags,
  projectSchema,
  type Project,
} from '@/lib/schemas/project';

type ProjectRow = Prisma.ProjectModel;

/** Thrown when an id doesn't name one of the owner's rows; routes answer 404. */
export class NotFoundError extends Error {}

/** A database row as the app's Project, or null when it doesn't pass the schema. */
export function projectFromRow(row: ProjectRow): Project | null {
  const parsed = projectSchema.safeParse({
    id: row.id,
    name: row.name,
    description: row.description,
    tags: row.tags,
    coverAssetId: row.coverAssetId,
    gameType: row.gameType,
    platformFocus: row.platformFocus,
    settings: row.settings,
    archived: row.archived,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });
  return parsed.success ? parsed.data : null;
}

/** The columns for a Project's content (everything but id, owner, and dates). */
export function projectColumns(project: Project) {
  return {
    name: project.name,
    description: project.description,
    tags: project.tags,
    coverAssetId: project.coverAssetId,
    gameType: project.gameType,
    platformFocus: project.platformFocus,
    settings: project.settings as Prisma.InputJsonValue,
    archived: project.archived,
  };
}

/** The columns for a Project, id and dates included (everything but the owner). */
export function projectToRow(project: Project) {
  return {
    ...projectColumns(project),
    id: project.id,
    createdAt: new Date(project.createdAt),
    updatedAt: new Date(project.updatedAt),
  };
}

/**
 * Projects in Postgres, scoped to one owner. Same interface as the browser's repository, and the
 * same rules: every write is validated with the zod schema, and rows that fail it are skipped and
 * counted on read rather than breaking the list.
 */
export function createDbProjectRepository(
  db: PrismaClient,
  ownerId: string,
): ProjectRepository & { listRows(): Promise<ProjectRow[]> } {
  async function mustGet(id: string): Promise<Project> {
    const row = await db.project.findFirst({ where: { id, ownerId } });
    const project = row && projectFromRow(row);
    if (!project) throw new NotFoundError(`Project ${id} not found`);
    return project;
  }

  async function write(project: Project): Promise<Project> {
    const parsed = projectSchema.parse(project);
    const row = await db.project.update({
      where: { id: parsed.id },
      data: projectColumns(parsed),
    });
    return projectFromRow(row) ?? parsed;
  }

  return {
    listRows: () => db.project.findMany({ where: { ownerId }, orderBy: { createdAt: 'asc' } }),

    async list() {
      const rows = await db.project.findMany({ where: { ownerId }, orderBy: { createdAt: 'asc' } });
      const projects = rows.map(projectFromRow).filter((p): p is Project => !!p);
      return { projects, skipped: rows.length - projects.length };
    },

    async get(id) {
      const row = await db.project.findFirst({ where: { id, ownerId } });
      return row ? projectFromRow(row) : null;
    },

    async create(input) {
      const data = newProjectSchema.parse({ ...input, tags: normalizeTags(input.tags) });
      const row = await db.project.create({
        data: {
          ...data,
          ownerId,
          coverAssetId: null,
          settings: defaultProjectSettings() as Prisma.InputJsonValue,
          archived: false,
        },
      });
      const project = projectFromRow(row);
      if (!project) throw new Error('Created project failed validation');
      return project;
    },

    async update(id, patch) {
      const current = await mustGet(id);
      return write({
        ...current,
        ...patch,
        ...(patch.tags ? { tags: normalizeTags(patch.tags) } : {}),
      });
    },

    async duplicate(id, name) {
      const source = await mustGet(id);
      const copy = projectSchema.parse({ ...structuredClone(source), name, archived: false });
      const row = await db.project.create({ data: { ...projectColumns(copy), ownerId } });
      const project = projectFromRow(row);
      if (!project) throw new Error('Duplicated project failed validation');
      return project;
    },

    async remove(id) {
      // Assets and the game manifest go with it (ON DELETE CASCADE).
      await db.project.deleteMany({ where: { id, ownerId } });
    },
  };
}

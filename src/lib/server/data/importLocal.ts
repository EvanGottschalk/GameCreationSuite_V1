import { z } from 'zod';
import { DATA_ERRORS } from '@config/data_config';
import type { PrismaClient } from '@/generated/prisma/client';
import { isValidFileKey } from '@/lib/files/fileKeys';
import { assetSchema, type Asset } from '@/lib/schemas/asset';
import { projectSchema, type Project } from '@/lib/schemas/project';
import type { StorageService } from '../storage/StorageService';
import { assetToColumns } from './assets';
import { isSyncedDocument, type DocumentStore } from './documents';
import { projectToRow } from './projects';

/** What the browser sends: its localStorage projects, assets, and UI-state documents. */
export const importBodySchema = z.object({
  projects: z.array(z.unknown()),
  assets: z.array(z.unknown()),
  documents: z.record(z.string(), z.unknown()),
});

export interface ImportResult {
  projects: number;
  assets: number;
  /** Files referenced by imported assets that exist in neither storage. */
  filesMissing: number;
}

export type ImportAnswer =
  | { status: 200; body: ImportResult }
  | { status: 400 | 409; body: { error: string } };

export interface ImportDeps {
  db: PrismaClient;
  ownerId: string;
  documents: DocumentStore;
  /** Where files live now (R2 when it's set up). */
  storage: StorageService;
  /** The local disk, where Phases 5–8 kept files; null when it's the same as `storage`. */
  oldStorage: StorageService | null;
}

/** Copies one file from the local disk into R2, if it's only on the disk. False if it's nowhere. */
async function ensureFile(key: string, deps: ImportDeps): Promise<boolean> {
  if ((await deps.storage.size(key)) !== null) return true;
  if (!deps.oldStorage) return false;
  const file = await deps.oldStorage.get(key);
  if (!file) return false;
  await deps.storage.put(key, file.body);
  return true;
}

/**
 * Moves a browser's Phase 3–8 data into an empty database, keeping ids and dates, so selections,
 * lineage, pins, covers, and generation threads still line up. Entries that don't pass the
 * schemas are left out (they stay in the browser). Refused once the owner has any project, so it
 * can't run twice or mix two browsers' data.
 */
export async function importLocalData(raw: unknown, deps: ImportDeps): Promise<ImportAnswer> {
  const body = importBodySchema.safeParse(raw);
  if (!body.success) return { status: 400, body: { error: DATA_ERRORS.badRequest } };
  const { db, ownerId } = deps;
  if ((await db.project.count({ where: { ownerId } })) > 0) {
    return { status: 409, body: { error: DATA_ERRORS.importNotEmpty } };
  }

  const projects = body.data.projects
    .map((p) => projectSchema.safeParse(p))
    .filter((r) => r.success)
    .map((r) => r.data as Project);
  const projectIds = new Set(projects.map((p) => p.id));
  const assets = body.data.assets
    .map((a) => assetSchema.safeParse(a))
    .filter((r) => r.success)
    .map((r) => r.data as Asset)
    .filter((a) => projectIds.has(a.projectId) && (!a.file || isValidFileKey(a.file.key)));

  let filesMissing = 0;
  const keys = [...new Set(assets.flatMap((a) => (a.file ? [a.file.key] : [])))];
  for (const key of keys) {
    if (!(await ensureFile(key, deps))) filesMissing += 1;
  }

  await db.$transaction([
    db.project.createMany({ data: projects.map((p) => ({ ...projectToRow(p), ownerId })) }),
    db.asset.createMany({
      data: assets.map((a) => ({
        ...assetToColumns(a),
        id: a.id,
        ownerId,
        createdAt: new Date(a.createdAt),
        updatedAt: new Date(a.updatedAt),
      })),
    }),
  ]);
  for (const [name, data] of Object.entries(body.data.documents)) {
    if (isSyncedDocument(name) && data !== null) await deps.documents.put(name, data);
  }
  return { status: 200, body: { projects: projects.length, assets: assets.length, filesMissing } };
}

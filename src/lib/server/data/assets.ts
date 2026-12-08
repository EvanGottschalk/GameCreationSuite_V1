import { DATA_ERRORS } from '@config/data_config';
import { Prisma, type PrismaClient } from '@/generated/prisma/client';
import { isValidFileKey, mimeTypeForKey } from '@/lib/files/fileKeys';
import type { AssetRepository } from '@/lib/repositories/AssetRepository';
import { assetSchema, newAssetSchema, type Asset, type NewAsset } from '@/lib/schemas/asset';
import { normalizeTags } from '@/lib/schemas/project';
import { NotFoundError } from './projects';

type AssetRow = Prisma.AssetModel;

/** Thrown when a request can't be saved as asked; routes answer 400 with the message. */
export class InvalidInputError extends Error {}

export function assetFromRow(row: AssetRow): Asset | null {
  const parsed = assetSchema.safeParse({
    id: row.id,
    projectId: row.projectId,
    name: row.name,
    description: row.description,
    purpose: row.purpose,
    categoryId: row.categoryId,
    promoType: row.promoType,
    tags: row.tags,
    kind: row.kind,
    text: row.text,
    file: row.file,
    source: row.source,
    lineage: row.lineage,
    onReferenceBoard: row.onReferenceBoard,
    pinnedReferenceIds: row.pinnedReferenceIds,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  });
  return parsed.success ? parsed.data : null;
}

const json = (value: unknown) =>
  value === null || value === undefined ? Prisma.DbNull : (value as Prisma.InputJsonValue);

/** The columns for an asset's content (everything but id, owner, and dates). */
export function assetToColumns(asset: Omit<Asset, 'id' | 'createdAt' | 'updatedAt'>) {
  return {
    projectId: asset.projectId,
    name: asset.name,
    description: asset.description,
    purpose: asset.purpose,
    categoryId: asset.categoryId,
    promoType: asset.promoType,
    tags: asset.tags,
    kind: asset.kind,
    text: asset.text,
    file: json(asset.file),
    fileKey: asset.file?.key ?? null,
    source: asset.source,
    lineage: json(asset.lineage),
    onReferenceBoard: asset.onReferenceBoard,
    pinnedReferenceIds: asset.pinnedReferenceIds,
  };
}

/** Reads the real size of a stored file (null when it's missing). */
export type FileSizer = (key: string) => Promise<number | null>;

/**
 * Asset records in Postgres, scoped to one owner. Creating an asset with a file checks the file on
 * the server: the key must be valid and exist in storage, and the stored size and the key's type
 * replace whatever the browser reported.
 */
export function createDbAssetRepository(
  db: PrismaClient,
  ownerId: string,
  fileSize: FileSizer,
): AssetRepository & {
  isFileUsed(key: string): Promise<boolean>;
  /** The distinct file keys a project's assets use. */
  projectFileKeys(projectId: string): Promise<string[]>;
  /** The distinct file keys these assets use. */
  assetFileKeys(ids: string[]): Promise<string[]>;
} {
  async function fileKeysWhere(where: Prisma.AssetWhereInput): Promise<string[]> {
    const rows = await db.asset.findMany({
      where: { ...where, ownerId, fileKey: { not: null } },
      select: { fileKey: true },
      distinct: ['fileKey'],
    });
    return rows.flatMap((r) => (r.fileKey ? [r.fileKey] : []));
  }

  async function ownsProjects(projectIds: string[]): Promise<boolean> {
    const unique = [...new Set(projectIds)];
    const count = await db.project.count({ where: { ownerId, id: { in: unique } } });
    return count === unique.length;
  }

  async function prepare(input: NewAsset): Promise<ReturnType<typeof assetToColumns>> {
    const data = newAssetSchema.parse({ ...input, tags: normalizeTags(input.tags) });
    if (data.file) {
      const { key } = data.file;
      const type = mimeTypeForKey(key);
      // The key may name another project: duplicated projects share their source's files.
      if (!isValidFileKey(key) || !type) {
        throw new InvalidInputError(DATA_ERRORS.badRequest);
      }
      const size = await fileSize(key);
      if (size === null) throw new InvalidInputError(DATA_ERRORS.fileMissing);
      data.file = { ...data.file, mimeType: type, size };
    }
    return assetToColumns(data);
  }

  async function createRows(inputs: NewAsset[]): Promise<Asset[]> {
    if (!inputs.length) return [];
    if (!(await ownsProjects(inputs.map((i) => i.projectId)))) {
      throw new NotFoundError(DATA_ERRORS.notFound);
    }
    const columns = await Promise.all(inputs.map(prepare));
    const rows = await db.$transaction(
      columns.map((data) => db.asset.create({ data: { ...data, ownerId } })),
    );
    return rows.map((row) => {
      const asset = assetFromRow(row);
      if (!asset) throw new Error('Created asset failed validation');
      return asset;
    });
  }

  return {
    async list() {
      const rows = await db.asset.findMany({ where: { ownerId }, orderBy: { createdAt: 'asc' } });
      const assets = rows.map(assetFromRow).filter((a): a is Asset => !!a);
      return { assets, skipped: rows.length - assets.length };
    },

    async create(input) {
      const [asset] = await createRows([input]);
      return asset;
    },

    createMany: createRows,

    async update(id, patch) {
      const row = await db.asset.findFirst({ where: { id, ownerId } });
      const current = row && assetFromRow(row);
      if (!current) throw new NotFoundError(`Asset ${id} not found`);
      const next = assetSchema.parse({
        ...current,
        ...patch,
        ...(patch.tags ? { tags: normalizeTags(patch.tags) } : {}),
      });
      // Only the patchable fields change; the project, kind, file, and source stay as they were.
      const saved = await db.asset.update({
        where: { id },
        data: assetToColumns({ ...next, projectId: current.projectId }),
      });
      return assetFromRow(saved) ?? next;
    },

    async remove(ids) {
      if (!ids.length) return;
      await db.asset.deleteMany({ where: { ownerId, id: { in: ids } } });
    },

    async isFileUsed(key) {
      return (await db.asset.count({ where: { fileKey: key } })) > 0;
    },

    async projectFileKeys(projectId) {
      return fileKeysWhere({ projectId });
    },

    async assetFileKeys(ids) {
      return ids.length ? fileKeysWhere({ id: { in: ids } }) : [];
    },
  };
}

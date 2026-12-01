import { DOCUMENT_MAX_BYTES, SYNCED_DOCUMENTS, type SyncedDocumentName } from '@config/data_config';
import type { Prisma, PrismaClient } from '@/generated/prisma/client';

export function isSyncedDocument(name: string): name is SyncedDocumentName {
  return (SYNCED_DOCUMENTS as readonly string[]).includes(name);
}

/** Byte length of a JSON text as it would be stored. */
export function jsonBytes(text: string): number {
  return new TextEncoder().encode(text).length;
}

/**
 * Saved UI state, one JSON document per store and owner. The documents are what zustand's persist
 * middleware writes (`{ state, version }`), so each store still validates its own data on load.
 */
export function createDocumentStore(db: PrismaClient, ownerId: string) {
  return {
    async get(name: SyncedDocumentName): Promise<unknown | null> {
      const row = await db.userDocument.findUnique({
        where: { ownerId_name: { ownerId, name } },
      });
      return row?.data ?? null;
    },

    async put(name: SyncedDocumentName, data: unknown): Promise<void> {
      const value = data as Prisma.InputJsonValue;
      await db.userDocument.upsert({
        where: { ownerId_name: { ownerId, name } },
        create: { ownerId, name, data: value },
        update: { data: value },
      });
    },

    async remove(name: SyncedDocumentName): Promise<void> {
      await db.userDocument.deleteMany({ where: { ownerId, name } });
    },

    /** Name → size in bytes, for Settings → Storage. */
    async sizes(): Promise<Record<string, number>> {
      const rows = await db.userDocument.findMany({ where: { ownerId } });
      return Object.fromEntries(rows.map((r) => [r.name, jsonBytes(JSON.stringify(r.data))]));
    },
  };
}

export type DocumentStore = ReturnType<typeof createDocumentStore>;

export const documentTooLarge = (text: string) => jsonBytes(text) > DOCUMENT_MAX_BYTES;

import { PrismaPg } from '@prisma/adapter-pg';
import { DB_POOL_MAX } from '@config/data_config';
import { PrismaClient } from '@/generated/prisma/client';

/** Thrown when DATABASE_URL is missing; the routes answer 503 with DATA_ERRORS.notConfigured. */
export class DatabaseNotConfiguredError extends Error {
  constructor() {
    super('DATABASE_URL is not set');
  }
}

// One client per server process. Kept on globalThis so dev-server reloads don't open new pools.
const globalForDb = globalThis as unknown as { gcsPrisma?: PrismaClient };

/** True when a usable DATABASE_URL is set (not the .env.example placeholder). */
export function isDatabaseConfigured(): boolean {
  const url = process.env.DATABASE_URL ?? '';
  return /^postgres(ql)?:\/\//.test(url) && !url.includes('@HOST/');
}

export function getDb(): PrismaClient {
  if (globalForDb.gcsPrisma) return globalForDb.gcsPrisma;
  if (!isDatabaseConfigured()) throw new DatabaseNotConfiguredError();
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL, max: DB_POOL_MAX });
  globalForDb.gcsPrisma = new PrismaClient({ adapter });
  return globalForDb.gcsPrisma;
}

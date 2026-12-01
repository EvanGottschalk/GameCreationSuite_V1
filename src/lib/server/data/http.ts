import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { DATA_ERRORS } from '@config/data_config';
import { DatabaseNotConfiguredError, getDb } from '@/lib/server/db';
import { ownerOf } from '@/lib/server/owner';
import { getStorageService } from '@/lib/server/storage';
import { createDbAssetRepository, InvalidInputError } from './assets';
import { createDocumentStore } from './documents';
import { createDbProjectRepository, NotFoundError } from './projects';
import { createUsageGuard } from './usage';

/** Everything a data route needs, scoped to the request's owner. */
export function dataFor(request: Request) {
  const db = getDb();
  const ownerId = ownerOf(request);
  const storage = getStorageService();
  return {
    db,
    ownerId,
    storage,
    projects: createDbProjectRepository(db, ownerId),
    assets: createDbAssetRepository(db, ownerId, (key) => storage.size(key)),
    documents: createDocumentStore(db, ownerId),
    usage: createUsageGuard(db, ownerId),
  };
}

export type DataContext = ReturnType<typeof dataFor>;

const error = (status: number, message: string) =>
  NextResponse.json({ error: message }, { status });

/** The status and message for an error thrown by a data route. */
export function errorAnswer(cause: unknown): { status: number; error: string } {
  if (cause instanceof DatabaseNotConfiguredError) {
    return { status: 503, error: DATA_ERRORS.notConfigured };
  }
  if (cause instanceof NotFoundError) return { status: 404, error: DATA_ERRORS.notFound };
  if (cause instanceof InvalidInputError) return { status: 400, error: cause.message };
  if (cause instanceof ZodError) return { status: 400, error: DATA_ERRORS.badRequest };
  return { status: 503, error: DATA_ERRORS.unavailable };
}

/** Runs a data route, turning thrown errors into JSON answers with a safe message. */
export async function handle(
  request: Request,
  run: (data: DataContext) => Promise<Response>,
): Promise<Response> {
  try {
    return await run(dataFor(request));
  } catch (cause) {
    const answer = errorAnswer(cause);
    if (answer.status >= 500 && !(cause instanceof DatabaseNotConfiguredError)) {
      console.error('[data]', cause);
    }
    return error(answer.status, answer.error);
  }
}

/** Reads a JSON body; null when it isn't JSON. */
export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export const badRequest = () => error(400, DATA_ERRORS.badRequest);

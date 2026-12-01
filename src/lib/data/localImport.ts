import {
  IMPORT_ROUTE,
  IMPORT_TEXT,
  LOCAL_IMPORT_MARK_KEY,
  SYNCED_DOCUMENTS,
} from '@config/data_config';
import { createLocalAssetRepository } from '@/lib/repositories/localAssetRepository';
import { createLocalProjectRepository } from '@/lib/repositories/localProjectRepository';
import { toast } from '@/stores/toastStore';
import { ApiError, apiJson } from './apiClient';

interface ImportResult {
  projects: number;
  assets: number;
  filesMissing: number;
}

let running: Promise<void> | null = null;

function readDocuments(): Record<string, unknown> {
  const documents: Record<string, unknown> = {};
  for (const name of SYNCED_DOCUMENTS) {
    const raw = localStorage.getItem(name);
    if (!raw) continue;
    try {
      documents[name] = JSON.parse(raw);
    } catch {
      // An unreadable document is left behind; the store starts from its defaults.
    }
  }
  return documents;
}

async function importOnce(): Promise<void> {
  if (typeof window === 'undefined' || localStorage.getItem(LOCAL_IMPORT_MARK_KEY)) return;
  const { projects } = await createLocalProjectRepository().list();
  // Nothing to move (a new browser, or one that never made a project).
  if (!projects.length) {
    localStorage.setItem(LOCAL_IMPORT_MARK_KEY, new Date().toISOString());
    return;
  }
  const { assets } = await createLocalAssetRepository().list();
  try {
    const result = await apiJson<ImportResult>(IMPORT_ROUTE, {
      method: 'POST',
      json: { projects, assets, documents: readDocuments() },
    });
    localStorage.setItem(LOCAL_IMPORT_MARK_KEY, new Date().toISOString());
    toast({
      title: IMPORT_TEXT.doneTitle(result.projects, result.assets),
      body: [
        IMPORT_TEXT.doneBody,
        result.filesMissing ? IMPORT_TEXT.filesMissing(result.filesMissing) : '',
      ]
        .filter(Boolean)
        .join(' '),
      tone: result.filesMissing ? 'danger' : 'success',
    });
  } catch (error) {
    // The database already has projects (another browser moved its data first): keep both apart.
    if (error instanceof ApiError && error.status === 409) {
      localStorage.setItem(LOCAL_IMPORT_MARK_KEY, new Date().toISOString());
      return;
    }
    // Database not set up or unreachable: the list request that follows shows why.
    if (error instanceof ApiError && (error.status === 503 || error.status === 0)) return;
    toast({ title: IMPORT_TEXT.failedTitle, body: IMPORT_TEXT.failedBody, tone: 'danger' });
  }
}

/**
 * Moves this browser's Phase 3–8 localStorage data into the database the first time the app runs
 * against an empty database. Runs once per page load; every repository read waits for it.
 */
export function ensureLocalImport(): Promise<void> {
  running ??= importOnce().catch(() => undefined);
  return running;
}

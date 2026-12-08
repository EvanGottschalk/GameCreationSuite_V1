import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { serverJsonStorage } from '@/lib/data/serverStorage';
import { ASSET_LIMITS } from '@config/assets_config';
import {
  GENERATION_ERRORS,
  GENERATION_LIMITS,
  GENERATION_STORAGE_KEY,
  GENERATION_STORAGE_VERSION,
  GENERATION_TOAST_TEXT,
  generatedAssetName,
  OUTPUT_ASSET_KIND,
  POLL_INTERVAL_MS,
  POLL_TICK_MS,
} from '@config/generation_config';
import { useAssetStore } from '@/features/assets/assetStore';
import { useSelectionStore } from '@/features/assets/selectionStore';
import { deleteFile, fileUrl, probeMediaUrl } from '@/lib/files/fileClient';
import { withUndo } from '@/lib/undo';
import {
  checkGeneration,
  submitGeneration,
  TransientCheckError,
  writeCopy,
} from '@/lib/generation/generationClient';
import type { Asset } from '@/lib/schemas/asset';
import {
  generationDraftSchema,
  generationJobSchema,
  type GenerationDraft,
  type GenerationJob,
  type JobStatusResponse,
} from '@/lib/schemas/generation';
import type { PreparedRequest } from './prepareGeneration';

const ACTIVE = new Set<GenerationJob['status']>(['submitting', 'queued', 'running']);
export const isActive = (job: GenerationJob) => ACTIVE.has(job.status);

/** What the panel passes to start(): the request plus what the thread should remember. */
export interface StartInput {
  projectId: string;
  request: PreparedRequest;
  draft: GenerationDraft;
  inputAssetIds: string[];
}

interface GenerationState {
  /** Every project's thread, oldest first. */
  jobs: GenerationJob[];
  /** Project id → the panel's form. */
  drafts: Record<string, Partial<GenerationDraft>>;

  setDraft: (projectId: string, patch: Partial<GenerationDraft>) => void;
  /** Queues a generation and adds it to the thread. */
  start: (input: StartInput) => Promise<GenerationJob>;
  /** Checks one job now. */
  poll: (jobId: string) => Promise<void>;
  /** Checks every running job that is due (called by the Workspace's poller). */
  pollDue: () => void;
  /** Saves a finished result as an asset (once). */
  save: (
    jobId: string,
    /** `label` names an untitled result: "New <label>" (its category, promo type, or copy kind). */
    options: { label: string | null; onReferenceBoard: boolean },
  ) => Promise<Asset | null>;
  /**
   * Removes an entry, with an Undo toast. Its file is deleted (unless it was saved) when the toast
   * closes.
   */
  discard: (jobId: string) => void;
  /** Removes a project's thread and its unsaved files (when the project is deleted). */
  removeProject: (projectId: string) => Promise<void>;
}

// Polling bookkeeping, not persisted.
const inFlight = new Set<string>();
const lastPolled = new Map<string, number>();
const failures = new Map<string, number>();

const nowIso = () => new Date().toISOString();

/** Files of entries that are being dropped and were never saved. */
const unsavedFiles = (jobs: GenerationJob[]) =>
  jobs.flatMap((j) => (j.output && !j.savedAssetId ? [j.output.key] : []));

function applyStatus(job: GenerationJob, res: JobStatusResponse): GenerationJob {
  switch (res.status) {
    case 'queued':
      return { ...job, status: 'queued', queuePosition: res.position };
    case 'running':
      return { ...job, status: 'running', queuePosition: undefined };
    case 'succeeded':
      return { ...job, status: 'succeeded', output: res.file, queuePosition: undefined };
    case 'failed':
      return { ...job, status: 'failed', error: res.error, queuePosition: undefined };
  }
}

/**
 * The Generation panel's thread and form. Jobs run on fal.ai; the Workspace polls them
 * (useGenerationPoller), so they keep going while the panel is closed. Persisted per browser;
 * `skipHydration`: call loadGenerations() first.
 */
export const useGenerationStore = create<GenerationState>()(
  persist(
    (set, get) => {
      const patchJob = (id: string, patch: Partial<GenerationJob>) =>
        set((s) => ({ jobs: s.jobs.map((j) => (j.id === id ? { ...j, ...patch } : j)) }));

      return {
        jobs: [],
        drafts: {},

        setDraft: (projectId, patch) =>
          set((s) => ({
            drafts: { ...s.drafts, [projectId]: { ...s.drafts[projectId], ...patch } },
          })),

        start: async ({ projectId, request, draft, inputAssetIds }) => {
          const promo = draft.purpose === 'promo';
          const { body } = request;
          const media = request.kind === 'generate' ? request.body : null;
          const job: GenerationJob = {
            id: crypto.randomUUID(),
            projectId,
            createdAt: nowIso(),
            outputType: draft.outputType,
            modelId: body.modelId,
            purpose: draft.purpose,
            categoryId: promo ? null : draft.categoryId,
            promoTypeId: promo ? draft.promoTypeId : null,
            formatId: promo ? draft.formatId : null,
            platformId: promo ? draft.platformId : null,
            copyKindId: request.kind === 'copy' ? draft.copyKindId : null,
            message: body.message,
            aspectRatio: media?.aspectRatio ?? 'auto',
            durationSeconds: media?.durationSeconds,
            loop: !!media?.loop,
            inputAssetIds,
            basedOnAssetId: draft.basedOnAssetId,
            status: 'submitting',
            savedAssetId: null,
          };
          // Keep the thread to threadMax entries; drop the oldest finished ones.
          const mine = get().jobs.filter((j) => j.projectId === projectId);
          const over = mine.length + 1 - GENERATION_LIMITS.threadMax;
          const dropped = over > 0 ? mine.filter((j) => !isActive(j)).slice(0, over) : [];
          const drop = new Set(dropped.map((j) => j.id));
          set((s) => ({ jobs: [...s.jobs.filter((j) => !drop.has(j.id)), job] }));
          void Promise.all(unsavedFiles(dropped).map(deleteFile));

          // Ad copy: Claude answers in one request.
          if (request.kind === 'copy') {
            try {
              const res = await writeCopy(request.body);
              patchJob(job.id, { status: 'succeeded', outputText: res.text, prompt: res.prompt });
            } catch (error) {
              patchJob(job.id, { status: 'failed', error: (error as Error).message });
            }
            return get().jobs.find((j) => j.id === job.id)!;
          }

          try {
            const res = await submitGeneration(request.body);
            patchJob(job.id, {
              status: 'queued',
              providerJobId: res.jobId,
              endpointId: res.endpointId,
              prompt: res.prompt,
              promptShortened: res.promptShortened,
            });
            lastPolled.set(job.id, Date.now());
          } catch (error) {
            patchJob(job.id, { status: 'failed', error: (error as Error).message });
          }
          return get().jobs.find((j) => j.id === job.id)!;
        },

        poll: async (jobId) => {
          const job = get().jobs.find((j) => j.id === jobId);
          if (!job || !job.providerJobId || !isActive(job) || inFlight.has(jobId)) return;
          if (Date.now() - Date.parse(job.createdAt) > GENERATION_LIMITS.jobTimeoutMs) {
            patchJob(jobId, { status: 'failed', error: GENERATION_ERRORS.timedOut });
            return;
          }
          inFlight.add(jobId);
          lastPolled.set(jobId, Date.now());
          try {
            const res = await checkGeneration(job);
            failures.delete(jobId);
            const current = get().jobs.find((j) => j.id === jobId);
            if (current) patchJob(jobId, applyStatus(current, res));
          } catch (error) {
            if (!(error instanceof TransientCheckError)) throw error;
            const count = (failures.get(jobId) ?? 0) + 1;
            failures.set(jobId, count);
            if (count >= GENERATION_LIMITS.pollFailuresMax) {
              patchJob(jobId, { status: 'failed', error: error.message });
            }
          } finally {
            inFlight.delete(jobId);
          }
        },

        pollDue: () => {
          const now = Date.now();
          for (const job of get().jobs) {
            if (!isActive(job) || !job.providerJobId) continue;
            const interval = POLL_INTERVAL_MS[job.outputType] ?? POLL_TICK_MS;
            if (now - (lastPolled.get(job.id) ?? 0) >= interval) void get().poll(job.id);
          }
        },

        save: async (jobId, { label, onReferenceBoard }) => {
          const job = get().jobs.find((j) => j.id === jobId);
          if (!job) return null;
          const isText = job.outputType === 'text';
          const kind = isText ? 'text' : OUTPUT_ASSET_KIND[job.outputType];
          if (!kind || (isText ? !job.outputText : !job.output)) return null;
          const assets = useAssetStore.getState();
          const existing = job.savedAssetId
            ? assets.assets.find((a) => a.id === job.savedAssetId)
            : undefined;
          if (existing) {
            if (onReferenceBoard && !existing.onReferenceBoard) {
              return assets.update(existing.id, { onReferenceBoard: true });
            }
            return existing;
          }
          // A new version keeps the original's description and pins; otherwise the
          // instructions describe it.
          const basedOn = job.basedOnAssetId
            ? assets.assets.find((a) => a.id === job.basedOnAssetId)
            : undefined;
          // fal returns image sizes; otherwise (videos, Cloudflare images) they're read here.
          const output = job.output;
          const file = !output
            ? null
            : kind === 'video' || !output.width
              ? { ...output, ...(await probeMediaUrl(fileUrl(output.key), output.mimeType)) }
              : output;
          const asset = await assets.addGenerated({
            projectId: job.projectId,
            name: (basedOn?.name ?? generatedAssetName(job.message, label)).slice(
              0,
              ASSET_LIMITS.nameMax,
            ),
            description: (basedOn?.description ?? job.message).slice(
              0,
              ASSET_LIMITS.descriptionMax,
            ),
            purpose: job.purpose,
            categoryId: job.purpose === 'promo' ? null : job.categoryId,
            promoType: job.promoTypeId,
            tags: basedOn?.tags ?? [],
            kind,
            text: isText ? job.outputText!.slice(0, ASSET_LIMITS.textMax) : null,
            file,
            source: 'generated',
            lineage: {
              inputAssetIds: job.inputAssetIds,
              model: job.modelId,
              endpoint: job.endpointId,
              prompt: job.prompt,
              jobId: job.providerJobId,
            },
            onReferenceBoard,
            pinnedReferenceIds: basedOn?.pinnedReferenceIds ?? [],
          });
          patchJob(jobId, { savedAssetId: asset.id });
          return asset;
        },

        discard: (jobId) => {
          const index = get().jobs.findIndex((j) => j.id === jobId);
          if (index === -1) return;
          const job = get().jobs[index];
          const without = (jobs: GenerationJob[]) => jobs.filter((j) => j.id !== jobId);
          set((s) => ({ jobs: without(s.jobs) }));
          withUndo({
            title: job.savedAssetId
              ? GENERATION_TOAST_TEXT.removed
              : GENERATION_TOAST_TEXT.discarded,
            undo: () =>
              set((s) => {
                const jobs = without(s.jobs);
                jobs.splice(Math.min(index, jobs.length), 0, job);
                return { jobs };
              }),
            commit: async () => {
              await Promise.all(unsavedFiles([job]).map(deleteFile));
            },
          });
        },

        removeProject: async (projectId) => {
          const mine = get().jobs.filter((j) => j.projectId === projectId);
          set((s) => {
            const drafts = { ...s.drafts };
            delete drafts[projectId];
            return { jobs: s.jobs.filter((j) => j.projectId !== projectId), drafts };
          });
          await Promise.all(unsavedFiles(mine).map(deleteFile));
        },
      };
    },
    {
      name: GENERATION_STORAGE_KEY,
      version: GENERATION_STORAGE_VERSION,
      storage: serverJsonStorage(),
      partialize: ({ jobs, drafts }) => ({ jobs, drafts }),
      merge: (persisted, current) => {
        const stored = (persisted ?? {}) as { jobs?: unknown[]; drafts?: unknown };
        const jobs = (Array.isArray(stored.jobs) ? stored.jobs : []).flatMap((raw) => {
          const parsed = generationJobSchema.safeParse(raw);
          if (!parsed.success) return [];
          // A job that was never sent (the page closed mid-request) can't be checked.
          const job = parsed.data;
          return job.status === 'submitting' && !job.providerJobId
            ? [{ ...job, status: 'failed' as const, error: GENERATION_ERRORS.interrupted }]
            : [job];
        });
        const drafts = Object.fromEntries(
          Object.entries(
            stored.drafts && typeof stored.drafts === 'object' ? stored.drafts : {},
          ).map(([projectId, raw]) => [
            projectId,
            generationDraftSchema.partial().safeParse(raw).data ?? {},
          ]),
        );
        return { ...current, jobs, drafts };
      },
      skipHydration: true,
    },
  ),
);

let hydrated = false;
/** Loads the stored thread once (also used before deleting a project). */
export async function loadGenerations(): Promise<void> {
  if (hydrated) return;
  hydrated = true;
  await useGenerationStore.persist.rehydrate();
}

/** Ticks a saved result on the Reference Board for the next generation. */
export function tickAsset(projectId: string, assetId: string) {
  useSelectionStore.getState().setMany(projectId, [assetId], true);
}

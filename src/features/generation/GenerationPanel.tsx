'use client';

import { Sparkles } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_VIDEO_SECONDS,
  GENERATION_LIMITS,
  GENERATION_PANEL_TEXT,
  GENERATION_TOAST_TEXT,
} from '@config/generation_config';
import { GENERATION_MODE_TEXT, type PresetStep } from '@config/panel_config';
import { providerEnvKeys, providerLabel } from '@config/providers_config';
import { pickAssets } from '@/features/assets/assetQuery';
import { useCategories, useProjectAssets } from '@/features/assets/hooks';
import { PanelEmpty, PanelShell } from '@/features/assets/PanelShell';
import { useSelectedIds, useSelectionStore } from '@/features/assets/selectionStore';
import { useProviderStatus } from '@/features/settings/useProviderStatus';
import { useWorkspaceProject } from '@/features/workspace/WorkspaceProjectContext';
import { findModel } from '@/lib/models';
import type { GenerationDraft, GenerationJob } from '@/lib/schemas/generation';
import { toast } from '@/stores/toastStore';
import { GenerationComposer } from './GenerationComposer';
import { GenerationEntry } from './GenerationEntry';
import { isActive, tickAsset, useGenerationStore } from './generationStore';
import { useGenerationDraft, useProjectJobs } from './hooks';
import { prepareGeneration } from './prepareGeneration';

const text = GENERATION_PANEL_TEXT;

/** The form values a past job was made with (for Regenerate / Try again). */
function draftFromJob(job: GenerationJob): GenerationDraft {
  return {
    categoryId: job.categoryId,
    outputType: job.outputType,
    models: { [job.outputType]: job.modelId },
    aspectRatio: job.aspectRatio,
    durationSeconds: job.durationSeconds ?? DEFAULT_VIDEO_SECONDS,
    loop: job.loop,
    message: job.message,
    basedOnAssetId: job.basedOnAssetId,
  };
}

/**
 * The Generation panel: a thread of past generations (with Save, Use as reference, Regenerate,
 * Discard) above a form that uses the ticked references. Jobs are polled by the Workspace.
 */
export function GenerationPanel({ params }: { params?: PresetStep['params'] }) {
  const project = useWorkspaceProject();
  const assets = useProjectAssets(project.id);
  const selectedIds = useSelectedIds(project.id);
  const { list: categories, label: categoryLabel } = useCategories(project);
  const { draft, model, setDraft } = useGenerationDraft(project);
  const jobs = useProjectJobs(project.id);
  const { status } = useProviderStatus();
  const [sending, setSending] = useState(false);
  const threadEnd = useRef<HTMLDivElement>(null);

  const ticked = useMemo(() => pickAssets(assets, selectedIds), [assets, selectedIds]);
  const basedOn = draft.basedOnAssetId
    ? (assets.find((a) => a.id === draft.basedOnAssetId) ?? null)
    : null;
  const prepared = useMemo(
    () => prepareGeneration({ project, assets, selectedIds, draft, model, categories }),
    [project, assets, selectedIds, draft, model, categories],
  );

  const active = jobs.filter(isActive).length;
  // The selected model's provider must be connected.
  const keyMissing =
    !!model && status.kind === 'ready' && !status.data.providers[model.provider]?.keyConfigured;
  const blocker = keyMissing
    ? {
        message: text.noKey(providerLabel(model.provider), providerEnvKeys(model.provider)),
        showSettingsLink: true,
      }
    : active >= GENERATION_LIMITS.activeJobsMax
      ? { message: text.tooManyActive(GENERATION_LIMITS.activeJobsMax), showSettingsLink: false }
      : null;

  // Keep the newest entry in view.
  const lastId = jobs.at(-1)?.id;
  useEffect(() => {
    threadEnd.current?.scrollIntoView({ block: 'end' });
  }, [lastId]);

  const store = useGenerationStore.getState();

  const run = async (input: Parameters<typeof store.start>[0]) => {
    setSending(true);
    try {
      const job = await store.start(input);
      if (job.status === 'failed')
        toast({ title: GENERATION_TOAST_TEXT.failed, body: job.error, tone: 'danger' });
    } finally {
      setSending(false);
    }
  };

  const generate = () => {
    if (!prepared.body) return;
    void run({
      projectId: project.id,
      body: prepared.body,
      draft,
      inputAssetIds: prepared.inputAssetIds,
    });
    // Like a chat: the instructions are sent, the rest of the form stays.
    setDraft({ message: '' });
  };

  const regenerate = (job: GenerationJob) => {
    const again = draftFromJob(job);
    const redo = prepareGeneration({
      project,
      assets,
      selectedIds: job.inputAssetIds,
      draft: again,
      model: findModel(job.modelId),
      categories,
    });
    if (!redo.body) {
      toast({
        title: GENERATION_TOAST_TEXT.failed,
        body: redo.problem ?? undefined,
        tone: 'danger',
      });
      return;
    }
    void run({
      projectId: project.id,
      body: redo.body,
      draft: again,
      inputAssetIds: redo.inputAssetIds,
    });
  };

  const save = async (job: GenerationJob, onReferenceBoard: boolean) => {
    const asset = await store.save(job.id, {
      categoryLabel: job.categoryId ? categoryLabel(job.categoryId) : null,
      onReferenceBoard,
    });
    if (!asset) return;
    if (onReferenceBoard) {
      tickAsset(project.id, asset.id);
      toast({ title: GENERATION_TOAST_TEXT.addedToBoard, body: asset.name });
    } else {
      useSelectionStore.getState().focus(project.id, asset.id);
      toast({ title: GENERATION_TOAST_TEXT.saved, body: asset.name });
    }
  };

  return (
    <PanelShell
      panel="generation"
      padded={false}
      toolbar={
        <p className="flex items-center gap-2 text-xs text-fg-muted">
          <Sparkles size={14} className="text-accent" aria-hidden />
          {GENERATION_MODE_TEXT[params?.mode ?? 'game']}
        </p>
      }
    >
      <div className="flex h-full min-h-0 flex-col">
        <div className="min-h-0 flex-1 overflow-auto p-3">
          {jobs.length === 0 ? (
            <PanelEmpty
              icon={<Sparkles size={22} aria-hidden />}
              title={text.emptyTitle}
              body={text.emptyBody}
            />
          ) : (
            <ol aria-label={text.threadLabel} className="flex flex-col gap-5">
              {jobs.map((job) => (
                <GenerationEntry
                  key={job.id}
                  job={job}
                  categoryLabel={categoryLabel(job.categoryId)}
                  actions={{
                    onSave: () => void save(job, false),
                    onUseAsReference: () => void save(job, true),
                    onOpen: () =>
                      job.savedAssetId &&
                      useSelectionStore.getState().focus(project.id, job.savedAssetId),
                    onRegenerate: () => regenerate(job),
                    onDiscard: () => void store.discard(job.id),
                  }}
                />
              ))}
            </ol>
          )}
          <div ref={threadEnd} />
        </div>
        <GenerationComposer
          draft={draft}
          model={model}
          setDraft={setDraft}
          categories={categories}
          ticked={ticked}
          basedOn={basedOn}
          prepared={prepared}
          blocker={blocker}
          sending={sending}
          onClearTicks={() => useSelectionStore.getState().clear(project.id)}
          onGenerate={generate}
        />
      </div>
    </PanelShell>
  );
}

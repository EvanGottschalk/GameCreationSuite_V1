'use client';

import { Gamepad2, Megaphone, Sparkles } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_VIDEO_SECONDS,
  GENERATION_LIMITS,
  GENERATION_PANEL_TEXT,
  GENERATION_TOAST_TEXT,
  type GenerationPurpose,
} from '@config/generation_config';
import { type PresetStep } from '@config/panel_config';
import {
  copyKindById,
  DEFAULT_COPY_KIND_ID,
  DEFAULT_PROMO_PLATFORM_ID,
  DEFAULT_PROMO_TYPE_ID,
  PROMO_PANEL_TEXT,
  promoTypeById,
} from '@config/promo_config';
import { providerEnvKeys, providerLabel } from '@config/providers_config';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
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
import { isActive, tickAsset, useGenerationStore, type StartInput } from './generationStore';
import { useGenerationDraft, useProjectJobs } from './hooks';
import { prepareGeneration } from './prepareGeneration';

const text = GENERATION_PANEL_TEXT;
const promoText = PROMO_PANEL_TEXT;

const PURPOSE_OPTIONS: { value: GenerationPurpose; label: string; icon: typeof Gamepad2 }[] = [
  { value: 'game', label: promoText.purposes.game, icon: Gamepad2 },
  { value: 'promo', label: promoText.purposes.promo, icon: Megaphone },
];

/** The form values a past job was made with (for Regenerate / Try again). */
function draftFromJob(job: GenerationJob): GenerationDraft {
  return {
    purpose: job.purpose,
    categoryId: job.categoryId,
    promoTypeId: job.promoTypeId ?? DEFAULT_PROMO_TYPE_ID,
    formatId: job.formatId,
    platformId: job.platformId ?? DEFAULT_PROMO_PLATFORM_ID,
    copyKindId: job.copyKindId ?? DEFAULT_COPY_KIND_ID,
    outputType: job.outputType,
    models: { [job.outputType]: job.modelId },
    aspectRatio: job.aspectRatio,
    durationSeconds: job.durationSeconds ?? DEFAULT_VIDEO_SECONDS,
    loop: job.loop,
    message: job.message,
    basedOnAssetId: job.basedOnAssetId,
  };
}

/** What a job made, in a word or two: its category, promo type, or (ad copy) copy kind. */
export function jobSubject(job: GenerationJob, categoryLabel: (id: string | null) => string) {
  if (job.purpose !== 'promo') return categoryLabel(job.categoryId);
  if (job.outputType === 'text') {
    return copyKindById(job.copyKindId)?.label ?? promoText.copyResultLabel;
  }
  return promoTypeById(job.promoTypeId)?.label ?? promoText.purposes.promo;
}

export interface GenerationPanelProps {
  params?: PresetStep['params'];
  /** Clears the preset's one-time `mode` once it has been applied. */
  clearMode?: () => void;
}

/**
 * The Generation panel: a thread of past generations (with Save, Use as reference, Regenerate,
 * Discard) above a form that uses the ticked references. Game asset or Promotional mode; a layout
 * preset can open it in either (`params.mode`). Jobs are polled by the Workspace.
 */
export function GenerationPanel({ params, clearMode }: GenerationPanelProps) {
  const project = useWorkspaceProject();
  const assets = useProjectAssets(project.id);
  const selectedIds = useSelectedIds(project.id);
  const { list: categories, label: categoryLabel } = useCategories(project);
  const { draft, model, setDraft } = useGenerationDraft(project);
  const jobs = useProjectJobs(project.id);
  const { status } = useProviderStatus();
  const [sending, setSending] = useState(false);
  const threadEnd = useRef<HTMLDivElement>(null);

  // A preset that opens the panel in a mode sets it once; afterwards the user's choice stands.
  const presetMode = params?.mode;
  useEffect(() => {
    if (!presetMode) return;
    useGenerationStore.getState().setDraft(project.id, { purpose: presetMode });
    clearMode?.();
  }, [presetMode, project.id, clearMode]);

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

  const run = async (input: StartInput) => {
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
    if (!prepared.request) return;
    void run({
      projectId: project.id,
      request: prepared.request,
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
    if (!redo.request) {
      toast({
        title: GENERATION_TOAST_TEXT.failed,
        body: redo.problem ?? undefined,
        tone: 'danger',
      });
      return;
    }
    void run({
      projectId: project.id,
      request: redo.request,
      draft: again,
      inputAssetIds: redo.inputAssetIds,
    });
  };

  const save = async (job: GenerationJob, onReferenceBoard: boolean) => {
    const asset = await store.save(job.id, {
      label: job.purpose === 'promo' || job.categoryId ? jobSubject(job, categoryLabel) : null,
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
        <SegmentedControl
          label={promoText.purposeLabel}
          size="sm"
          options={PURPOSE_OPTIONS}
          value={draft.purpose}
          onChange={(purpose) => setDraft({ purpose })}
        />
      }
    >
      <div className="flex h-full min-h-0 flex-col" data-purpose={draft.purpose}>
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
                  subject={jobSubject(job, categoryLabel)}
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

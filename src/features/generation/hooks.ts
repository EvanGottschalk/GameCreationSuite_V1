'use client';

import { useEffect, useMemo } from 'react';
import { ASPECT_RATIO_IDS, OUTPUT_TYPES, POLL_TICK_MS } from '@config/generation_config';
import { resolveModel } from '@/lib/models';
import type { GenerationJob } from '@/lib/schemas/generation';
import type { Project } from '@/lib/schemas/project';
import { useAppSettingsStore } from '@/stores/appSettingsStore';
import { loadGenerations, useGenerationStore } from './generationStore';
import { defaultDraft, type GenerationDraft } from './prepareGeneration';

/**
 * The project's Generation form: stored values over the defaults. A stored category, output type,
 * or shape that no longer exists falls back to the default.
 */
export function useGenerationDraft(project: Project) {
  const stored = useGenerationStore((s) => s.drafts[project.id]);
  const appModels = useAppSettingsStore((s) => s.defaultModels);

  const draft = useMemo<GenerationDraft>(() => {
    const base = defaultDraft(project);
    const merged = { ...base, ...stored };
    const type = OUTPUT_TYPES.find((t) => t.id === merged.outputType);
    if (!type?.available) merged.outputType = base.outputType;
    if (!ASPECT_RATIO_IDS.includes(merged.aspectRatio)) merged.aspectRatio = base.aspectRatio;
    return merged;
  }, [project, stored]);

  // Panel choice → project setting → app setting → config default.
  const model = resolveModel(
    draft.outputType,
    draft.models,
    project.settings.modelOverrides,
    appModels,
  );
  const setDraft = (patch: Partial<GenerationDraft>) =>
    useGenerationStore.getState().setDraft(project.id, patch);
  return { draft, model, setDraft };
}

const EMPTY: GenerationJob[] = [];

/** The project's thread, oldest first. */
export function useProjectJobs(projectId: string): GenerationJob[] {
  const jobs = useGenerationStore((s) => s.jobs);
  return useMemo(() => {
    const mine = jobs.filter((j) => j.projectId === projectId);
    return mine.length ? mine : EMPTY;
  }, [jobs, projectId]);
}

/**
 * Loads the stored thread and keeps running jobs moving. Mounted by the Workspace, so jobs
 * progress even when the Generation panel is closed.
 */
export function useGenerationPoller() {
  useEffect(() => {
    void loadGenerations();
    // Default models come from Settings.
    if (!useAppSettingsStore.getState().hydrated) void useAppSettingsStore.persist.rehydrate();
    const timer = setInterval(() => useGenerationStore.getState().pollDue(), POLL_TICK_MS);
    return () => clearInterval(timer);
  }, []);
}

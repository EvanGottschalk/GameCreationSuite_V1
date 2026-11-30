'use client';

import { useMemo } from 'react';
import { UNCATEGORIZED_LABEL } from '@config/assets_config';
import { resolveCategories, type ResolvedCategory } from '@/features/projects/categories';
import type { Asset } from '@/lib/schemas/asset';
import type { Project } from '@/lib/schemas/project';
import { projectAssets } from './assetQuery';
import { useAssetStore } from './assetStore';

/** A project's assets, newest first. */
export function useProjectAssets(projectId: string): Asset[] {
  const assets = useAssetStore((s) => s.assets);
  return useMemo(() => projectAssets(assets, projectId), [assets, projectId]);
}

/** The project's categories (overrides applied), plus a label lookup. */
export function useCategories(project: Project) {
  return useMemo(() => {
    const list = resolveCategories(project.settings);
    const byId = new Map<string, ResolvedCategory>(list.map((c) => [c.id, c]));
    // An asset whose custom category was removed reads as having none.
    const label = (id: string | null) => (id && byId.get(id)?.label) || UNCATEGORIZED_LABEL;
    return { list, label };
  }, [project.settings]);
}

/** Category options for a select, with "No category" first. */
export function categoryOptions(list: ResolvedCategory[], noneValue: string) {
  return [
    { value: noneValue, label: UNCATEGORIZED_LABEL },
    ...list.map((c) => ({ value: c.id, label: c.label })),
  ];
}

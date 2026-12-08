'use client';

import { Check, Library, Pin, Search, SearchX } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  ASSET_KIND_FILTER_LABELS,
  ASSET_KINDS,
  ASSET_LIBRARY_TEXT,
  ASSET_PURPOSE_LABELS,
  ASSET_PURPOSES,
  ASSET_SOURCE_LABELS,
  ASSET_SOURCES,
  UNCATEGORIZED_LABEL,
} from '@config/assets_config';
import { Button } from '@/components/ui/Button';
import { InlineSelect } from '@/components/ui/InlineSelect';
import { cn } from '@/lib/cn';
import { useWorkspaceProject } from '@/features/workspace/WorkspaceProjectContext';
import {
  EMPTY_FILTERS,
  filterAssets,
  filtersActive,
  NO_CATEGORY,
  usedTags,
  type AssetFilters,
} from '../assetQuery';
import { AssetThumb } from '../AssetThumb';
import { useCategories, useProjectAssets } from '../hooks';
import { PanelEmpty, PanelShell } from '../PanelShell';
import { useFocusedId, useSelectedIds, useSelectionStore } from '../selectionStore';

const text = ASSET_LIBRARY_TEXT;

const anyOption = (label: string) => ({ value: 'any', label });

/** Every asset in the project, with filters. Clicking one opens it in Preview and Inspector. */
export function AssetLibraryPanel() {
  const project = useWorkspaceProject();
  const assets = useProjectAssets(project.id);
  const { list: categories } = useCategories(project);
  const focusedId = useFocusedId(project.id);
  const selectedIds = useSelectedIds(project.id);
  const [filters, setFilters] = useState<AssetFilters>(EMPTY_FILTERS);

  const visible = useMemo(() => filterAssets(assets, filters), [assets, filters]);
  const tags = useMemo(() => usedTags(assets), [assets]);
  const selected = new Set(selectedIds);
  const set = (patch: Partial<AssetFilters>) => setFilters((f) => ({ ...f, ...patch }));

  const toolbar = (
    <>
      <label className="relative flex min-w-40 flex-1 items-center">
        <span className="sr-only">{text.searchLabel}</span>
        <Search
          size={14}
          aria-hidden
          className="pointer-events-none absolute left-2 text-fg-faint"
        />
        <input
          type="search"
          value={filters.search}
          placeholder={text.searchPlaceholder}
          onChange={(e) => set({ search: e.target.value })}
          className="h-8 w-full rounded-input border border-line bg-surface-raised pr-2 pl-7 text-xs text-fg placeholder:text-fg-faint hover:border-line-strong focus-visible:border-accent focus-visible:outline-offset-0"
        />
      </label>
      <InlineSelect
        label={text.kindLabel}
        value={filters.kind}
        onChange={(e) => set({ kind: e.target.value as AssetFilters['kind'] })}
        options={[
          anyOption(`${text.kindLabel}: ${text.any}`),
          ...ASSET_KINDS.map((k) => ({ value: k, label: ASSET_KIND_FILTER_LABELS[k] })),
        ]}
      />
      <InlineSelect
        label={text.categoryLabel}
        value={filters.categoryId}
        onChange={(e) => set({ categoryId: e.target.value })}
        options={[
          anyOption(text.anyCategory),
          ...categories.map((c) => ({ value: c.id, label: c.label })),
          { value: NO_CATEGORY, label: UNCATEGORIZED_LABEL },
        ]}
      />
      <InlineSelect
        label={text.purposeLabel}
        value={filters.purpose}
        onChange={(e) => set({ purpose: e.target.value as AssetFilters['purpose'] })}
        options={[
          anyOption(`${text.purposeLabel}: ${text.any}`),
          ...ASSET_PURPOSES.map((p) => ({ value: p, label: ASSET_PURPOSE_LABELS[p] })),
        ]}
      />
      <InlineSelect
        label={text.sourceLabel}
        value={filters.source}
        onChange={(e) => set({ source: e.target.value as AssetFilters['source'] })}
        options={[
          anyOption(`${text.sourceLabel}: ${text.any}`),
          ...ASSET_SOURCES.map((s) => ({ value: s, label: ASSET_SOURCE_LABELS[s] })),
        ]}
      />
      {tags.length > 0 && (
        <InlineSelect
          label={text.tagLabel}
          value={filters.tag}
          onChange={(e) => set({ tag: e.target.value })}
          options={[
            { value: '', label: `${text.tagLabel}: ${text.any}` },
            ...tags.map((t) => ({ value: t, label: t })),
          ]}
        />
      )}
    </>
  );

  const footer = assets.length > 0 && (
    <>
      <p className="mr-auto text-xs text-fg-muted" aria-live="polite">
        {text.count(visible.length)}
      </p>
      {filtersActive(filters) && (
        <Button variant="ghost" size="sm" onClick={() => setFilters(EMPTY_FILTERS)}>
          {text.clearFilters}
        </Button>
      )}
    </>
  );

  return (
    <PanelShell panel="assetLibrary" toolbar={toolbar} footer={footer}>
      {assets.length === 0 ? (
        <PanelEmpty
          icon={<Library size={22} aria-hidden />}
          title={text.emptyTitle}
          body={text.emptyBody}
        />
      ) : visible.length === 0 ? (
        <PanelEmpty
          icon={<SearchX size={22} aria-hidden />}
          title={text.noMatchTitle}
          body={text.noMatchBody}
          actions={
            <Button size="sm" onClick={() => setFilters(EMPTY_FILTERS)}>
              {text.clearFilters}
            </Button>
          }
        />
      ) : (
        <ul
          aria-label={text.itemsLabel}
          className="grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-2"
        >
          {visible.map((asset) => {
            const focused = asset.id === focusedId;
            return (
              <li key={asset.id} data-asset={asset.id}>
                <button
                  type="button"
                  aria-pressed={focused}
                  onClick={() => useSelectionStore.getState().focus(project.id, asset.id)}
                  className={cn(
                    'flex w-full flex-col rounded-tile border text-left transition-colors duration-fast',
                    focused
                      ? 'border-accent bg-accent-soft'
                      : 'border-line bg-surface-raised hover:border-line-strong',
                  )}
                >
                  <span className="relative">
                    <AssetThumb asset={asset} className="aspect-square w-full rounded-t-tile" />
                    <span className="absolute top-1 right-1 flex gap-1">
                      {asset.onReferenceBoard && (
                        <span
                          title={text.onBoard}
                          className="flex size-5 items-center justify-center rounded-full bg-surface/80 text-fg-muted"
                        >
                          <Pin size={10} aria-label={text.onBoard} />
                        </span>
                      )}
                      {selected.has(asset.id) && (
                        <span className="flex size-5 items-center justify-center rounded-full bg-accent text-accent-contrast">
                          <Check size={11} strokeWidth={3} aria-hidden />
                        </span>
                      )}
                    </span>
                  </span>
                  <span className="truncate px-2 py-1.5 text-xs text-fg">{asset.name}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </PanelShell>
  );
}

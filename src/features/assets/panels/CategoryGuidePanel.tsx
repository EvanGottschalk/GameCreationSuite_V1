'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { CATEGORY_GUIDE_TEXT } from '@config/assets_config';
import { projectRoutes } from '@config/routes_config';
import { buttonClasses } from '@/components/ui/Button';
import { useWorkspaceProject } from '@/features/workspace/WorkspaceProjectContext';
import type { ResolvedCategory } from '@/features/projects/categories';
import { Pill } from '@/components/ui/Pill';
import { useCategories, useProjectAssets } from '../hooks';
import { PanelShell } from '../PanelShell';

const text = CATEGORY_GUIDE_TEXT;
// Project Settings tab that edits categories.
const CATEGORIES_TAB = 'categories';

function CategoryItem({ category, count }: { category: ResolvedCategory; count: number }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="flex flex-col gap-1.5 border-t border-line py-3 first:border-t-0 first:pt-0">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-display text-sm font-semibold text-fg">{category.label}</h3>
        <Pill>{category.builtIn ? text.builtIn : text.custom}</Pill>
        {category.overridden && <Pill tone="accent">{text.edited}</Pill>}
        <span className="ml-auto text-xs text-fg-muted">{text.assetCount(count)}</span>
      </div>
      <p className="text-sm text-fg-muted">{category.summary}</p>
      <p className={open ? 'text-xs leading-relaxed text-fg' : 'line-clamp-2 text-xs text-fg'}>
        {category.aiDescription}
      </p>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="w-fit text-xs text-accent hover:underline"
      >
        {open ? text.showLess : text.showMore}
      </button>
    </li>
  );
}

/** How the AI reads each of the project's categories, with asset counts. Edited in Project Settings. */
export function CategoryGuidePanel() {
  const project = useWorkspaceProject();
  const { list } = useCategories(project);
  const assets = useProjectAssets(project.id);
  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const a of assets) {
      if (a.categoryId) map.set(a.categoryId, (map.get(a.categoryId) ?? 0) + 1);
    }
    return map;
  }, [assets]);

  return (
    <PanelShell
      panel="categoryGuide"
      toolbar={
        <>
          <p className="mr-auto text-xs text-fg-muted">{text.intro}</p>
          <Link
            href={projectRoutes.settings(project.id, CATEGORIES_TAB)}
            className={buttonClasses('secondary', 'sm')}
          >
            {text.edit}
          </Link>
        </>
      }
    >
      <ul>
        {list.map((c) => (
          <CategoryItem key={c.id} category={c} count={counts.get(c.id) ?? 0} />
        ))}
      </ul>
    </PanelShell>
  );
}

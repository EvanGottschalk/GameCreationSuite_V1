'use client';

import { MoreHorizontal } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PROJECTS_TEXT, PROJECT_TOAST_TEXT, type ProjectViewMode } from '@config/projects_config';
import { projectRoutes } from '@config/routes_config';
import { Menu, type MenuEntry } from '@/components/ui/Menu';
import { cn } from '@/lib/cn';
import type { Project } from '@/lib/schemas/project';
import { toast } from '@/stores/toastStore';
import { useAssetStore } from '@/features/assets/assetStore';
import { duplicateProjectWithAssets } from '@/features/assets/projectAssets';
import { fileUrl } from '@/lib/files/fileClient';
import { monogram, relativeTime } from './projectQuery';
import { useProjectStore } from './projectStore';

const text = PROJECTS_TEXT;

/** The project's cover image, or its monogram when it has none (or the image is gone). */
function ProjectCover({ project, className }: { project: Project; className: string }) {
  const cover = useAssetStore((s) =>
    project.coverAssetId ? s.assets.find((a) => a.id === project.coverAssetId) : undefined,
  );
  if (cover?.file && cover.kind === 'image') {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- user files from /api/files; no optimizer
      <img
        src={fileUrl(cover.file.key)}
        alt=""
        className={cn('bg-surface-sunken object-cover', className)}
      />
    );
  }
  return (
    <div
      aria-hidden
      className={cn('flex items-center justify-center bg-surface-sunken text-fg-faint', className)}
    >
      {monogram(project.name)}
    </div>
  );
}

/**
 * The project name, as the link that opens it. Its ::after covers the whole card (the card is
 * `relative`), so a click anywhere opens the project, while it stays one ordinary link for the
 * keyboard, screen readers, and "open in new tab". The focus ring is drawn around the card.
 */
function OpenLink({ project, rounded }: { project: Project; rounded: string }) {
  return (
    <Link
      href={projectRoutes.workspace(project.id)}
      className={cn(
        'truncate focus-visible:outline-none',
        'after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-focus',
        rounded,
      )}
    >
      {project.name}
    </Link>
  );
}

function Tags({ tags }: { tags: string[] }) {
  if (!tags.length) return null;
  return (
    <ul className="flex flex-wrap gap-1" aria-label={text.tagsLabel}>
      {tags.map((tag) => (
        <li
          key={tag}
          className="rounded-input bg-surface-sunken px-1.5 py-0.5 text-xs text-fg-muted"
        >
          {tag}
        </li>
      ))}
    </ul>
  );
}

function useProjectMenu(project: Project, onRequestDelete: (p: Project) => void): MenuEntry[] {
  const router = useRouter();
  const { update } = useProjectStore.getState();
  return [
    {
      kind: 'item',
      id: 'settings',
      label: text.settings,
      onSelect: () => router.push(projectRoutes.settings(project.id)),
    },
    {
      kind: 'item',
      id: 'duplicate',
      label: text.duplicate,
      onSelect: async () => {
        const copy = await duplicateProjectWithAssets(project.id, text.duplicateName(project.name));
        toast({ title: PROJECT_TOAST_TEXT.duplicated, body: copy.name, tone: 'success' });
      },
    },
    {
      kind: 'item',
      id: 'archive',
      label: project.archived ? text.unarchive : text.archive,
      onSelect: async () => {
        await update(project.id, { archived: !project.archived });
        toast(
          project.archived
            ? { title: PROJECT_TOAST_TEXT.unarchived, body: project.name }
            : { title: PROJECT_TOAST_TEXT.archived, body: PROJECT_TOAST_TEXT.archivedBody },
        );
      },
    },
    { kind: 'separator', id: 'sep' },
    { kind: 'item', id: 'delete', label: text.delete, onSelect: () => onRequestDelete(project) },
  ];
}

export interface ProjectCardProps {
  project: Project;
  view: ProjectViewMode;
  onRequestDelete: (project: Project) => void;
}

/** One project in the Projects grid (card) or list (row). */
export function ProjectCard({ project, view, onRequestDelete }: ProjectCardProps) {
  const entries = useProjectMenu(project, onRequestDelete);
  const assetCount = useAssetStore(
    (s) => s.assets.filter((a) => a.projectId === project.id).length,
  );
  const edited = text.edited(relativeTime(project.updatedAt));

  // Sits above the card-wide link, so it opens its menu instead of the project.
  const menu = (
    <div className="relative z-10">
      <Menu
        iconTrigger
        align="end"
        label={text.moreActions(project.name)}
        trigger={<MoreHorizontal size={16} aria-hidden />}
        entries={entries}
      />
    </div>
  );
  const archived = project.archived && (
    <span className="rounded-input bg-surface-sunken px-1.5 py-0.5 text-xs text-fg-muted">
      {text.archivedBadge}
    </span>
  );

  if (view === 'list') {
    return (
      <li
        data-project={project.id}
        className="relative grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 rounded-tile border border-line bg-surface px-3 py-2.5 transition-colors duration-fast hover:border-line-strong md:grid-cols-[auto_minmax(0,1.4fr)_auto_auto]"
      >
        <ProjectCover
          project={project}
          className="size-10 rounded-control font-display text-sm font-semibold"
        />
        <div className="flex min-w-0 flex-col">
          <h3 className="flex items-center gap-2 font-display text-sm font-semibold text-fg">
            <OpenLink project={project} rounded="after:rounded-tile" />
            {archived}
          </h3>
          <p className="truncate text-xs text-fg-muted">
            {project.description || text.noDescription}
          </p>
        </div>
        <span className="hidden text-xs text-fg-faint md:block">{edited}</span>
        {menu}
      </li>
    );
  }

  return (
    <li
      data-project={project.id}
      className="relative flex flex-col rounded-panel border border-line bg-surface transition-colors duration-fast hover:border-line-strong"
    >
      <div className="relative">
        <ProjectCover
          project={project}
          className={cn(
            'aspect-[16/9] w-full rounded-t-panel font-display text-4xl font-semibold',
            project.archived && 'opacity-60',
          )}
        />
        {archived && <div className="absolute top-2.5 left-2.5">{archived}</div>}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 flex-col gap-1">
            <h3 className="flex font-display text-base font-semibold text-fg">
              <OpenLink project={project} rounded="after:rounded-panel" />
            </h3>
            <p className="line-clamp-2 text-sm text-fg-muted">
              {project.description || text.noDescription}
            </p>
          </div>
          {menu}
        </div>
        <Tags tags={project.tags} />
        <p className="mt-auto flex flex-col border-t border-line pt-3 text-xs">
          <span className="text-fg-muted">{text.assetCount(assetCount)}</span>
          <span className="text-fg-faint">{edited}</span>
        </p>
      </div>
    </li>
  );
}

'use client';

import { Monitor, MoreHorizontal, Smartphone } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { GAME_TYPES, PLATFORM_FOCUSES } from '@config/game_platform_config';
import { PROJECTS_TEXT, PROJECT_TOAST_TEXT, type ProjectViewMode } from '@config/projects_config';
import { projectRoutes } from '@config/routes_config';
import { buttonClasses } from '@/components/ui/Button';
import { Menu, type MenuEntry } from '@/components/ui/Menu';
import { cn } from '@/lib/cn';
import type { Project } from '@/lib/schemas/project';
import { toast } from '@/stores/toastStore';
import { monogram, relativeTime } from './projectQuery';
import { useProjectStore } from './projectStore';

const text = PROJECTS_TEXT;

/** "Mobile first" / "Web first" badge. */
export function PlatformBadge({ project }: { project: Project }) {
  const focus = PLATFORM_FOCUSES.find((f) => f.id === project.platformFocus);
  const Icon = project.platformFocus === 'mobile_first' ? Smartphone : Monitor;
  return (
    <span className="inline-flex h-6 items-center gap-1.5 rounded-input border border-line px-2 text-xs text-fg-muted">
      <Icon size={12} aria-hidden />
      {focus?.label}
    </span>
  );
}

function GameTypeChip({ project }: { project: Project }) {
  return (
    <span className="inline-flex h-6 items-center rounded-input bg-surface-raised px-2 text-xs font-medium text-fg">
      {GAME_TYPES.find((t) => t.id === project.gameType)?.label}
    </span>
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
  const { duplicate, update } = useProjectStore.getState();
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
        const copy = await duplicate(project.id, text.duplicateName(project.name));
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
  const edited = text.edited(relativeTime(project.updatedAt));

  const editLink = (
    <Link
      href={projectRoutes.workspace(project.id)}
      aria-label={text.editLabel(project.name)}
      className={buttonClasses('secondary', 'sm')}
    >
      {text.edit}
    </Link>
  );
  const menu = (
    <Menu
      iconTrigger
      align="end"
      label={text.moreActions(project.name)}
      trigger={<MoreHorizontal size={16} aria-hidden />}
      entries={entries}
    />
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
        className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 rounded-tile border border-line bg-surface px-3 py-2.5 md:grid-cols-[auto_minmax(0,1.4fr)_minmax(0,1fr)_auto]"
      >
        <div
          aria-hidden
          className="flex size-10 items-center justify-center rounded-control bg-surface-sunken font-display text-sm font-semibold text-fg-faint"
        >
          {monogram(project.name)}
        </div>
        <div className="flex min-w-0 flex-col">
          <h3 className="flex items-center gap-2 truncate font-display text-sm font-semibold text-fg">
            {project.name}
            {archived}
          </h3>
          <p className="truncate text-xs text-fg-muted">
            {project.description || text.noDescription}
          </p>
        </div>
        <div className="hidden min-w-0 flex-wrap items-center gap-1.5 md:flex">
          <GameTypeChip project={project} />
          <PlatformBadge project={project} />
          <span className="text-xs text-fg-faint">{edited}</span>
        </div>
        <div className="flex items-center gap-1">
          {editLink}
          {menu}
        </div>
      </li>
    );
  }

  return (
    <li
      data-project={project.id}
      className="flex flex-col rounded-panel border border-line bg-surface transition-colors duration-fast hover:border-line-strong"
    >
      <div
        className={cn(
          'relative flex aspect-[16/9] items-center justify-center rounded-t-panel bg-surface-sunken',
          project.archived && 'opacity-60',
        )}
      >
        <span aria-hidden className="font-display text-4xl font-semibold text-fg-faint">
          {monogram(project.name)}
        </span>
        <div className="absolute top-2.5 left-2.5 flex gap-1.5">
          <GameTypeChip project={project} />
          {archived}
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 flex-col gap-1">
            <h3 className="truncate font-display text-base font-semibold text-fg">
              {project.name}
            </h3>
            <p className="line-clamp-2 text-sm text-fg-muted">
              {project.description || text.noDescription}
            </p>
          </div>
          {menu}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <PlatformBadge project={project} />
          <Tags tags={project.tags} />
        </div>
        <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3">
          <p className="flex flex-col text-xs">
            <span className="text-fg-muted">{text.noAssets}</span>
            <span className="text-fg-faint">{edited}</span>
          </p>
          {editLink}
        </div>
      </div>
    </li>
  );
}

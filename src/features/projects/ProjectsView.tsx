'use client';

import { FolderKanban, LayoutGrid, List, Plus, Search, SearchX } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import {
  DEFAULT_PROJECT_SORT,
  DEFAULT_PROJECT_VIEW,
  PROJECT_SORTS,
  PROJECTS_SKELETON_CARDS,
  PROJECTS_TEXT,
  type ProjectSortId,
  type ProjectViewMode,
} from '@config/projects_config';
import { EmptyState } from '@/components/shell/EmptyState';
import { LoadErrorState } from '@/components/shell/LoadErrorState';
import { SectionHeader } from '@/components/shell/SectionHeader';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { IconButton } from '@/components/ui/IconButton';
import { Skeleton, SkeletonGroup } from '@/components/ui/Skeleton';
import { cn } from '@/lib/cn';
import type { Project } from '@/lib/schemas/project';
import { CreateProjectDialog } from './CreateProjectDialog';
import { DeleteProjectDialog } from './DeleteProjectDialog';
import { ProjectCard } from './ProjectCard';
import { retryProjectData, useLoadProjectData, useProjectDataError } from './projectData';
import { queryProjects } from './projectQuery';
import { useProjectStore } from './projectStore';

/** Placeholder cards while the project list loads. */
function ProjectsSkeleton() {
  return (
    <SkeletonGroup className="mx-auto grid w-full max-w-7xl grid-cols-[repeat(auto-fill,minmax(17rem,1fr))] content-start gap-4 p-5">
      {Array.from({ length: PROJECTS_SKELETON_CARDS }, (_, i) => (
        <div key={i} className="overflow-hidden rounded-panel border border-line bg-surface">
          <Skeleton className="aspect-[16/10] w-full rounded-none" />
          <div className="flex flex-col gap-2.5 p-4">
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-6 w-24" />
          </div>
        </div>
      ))}
    </SkeletonGroup>
  );
}

const text = PROJECTS_TEXT;

const CONTROL = cn(
  'h-8 rounded-input border border-line bg-surface-raised text-sm text-fg',
  'transition-colors duration-fast hover:border-line-strong focus-visible:border-accent',
  'focus-visible:outline-offset-0',
);

/** The Projects section: toolbar (search, sort, archived, view) and the project grid or list. */
export function ProjectsView() {
  const projects = useProjectStore((s) => s.projects);
  const loaded = useProjectStore((s) => s.loaded);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<ProjectSortId>(DEFAULT_PROJECT_SORT);
  const [showArchived, setShowArchived] = useState(false);
  const [view, setView] = useState<ProjectViewMode>(DEFAULT_PROJECT_VIEW);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<Project | null>(null);

  useLoadProjectData();
  const loadError = useProjectDataError();

  const visible = useMemo(
    () => queryProjects(projects, { search, sort, showArchived }),
    [projects, search, sort, showArchived],
  );

  const newButton = (size: 'sm' | 'md') => (
    <Button
      variant="primary"
      size={size}
      icon={<Plus size={15} aria-hidden />}
      onClick={() => setCreating(true)}
    >
      {text.newProject}
    </Button>
  );

  let body: ReactNode = null;
  if (loadError) {
    body = <LoadErrorState message={loadError} onRetry={retryProjectData} />;
  } else if (!loaded) {
    body = <ProjectsSkeleton />;
  } else if (projects.length === 0) {
    body = (
      <EmptyState
        icon={<FolderKanban size={20} aria-hidden />}
        title={text.emptyTitle}
        body={text.emptyBody}
        actions={newButton('md')}
      />
    );
  } else if (visible.length === 0) {
    body = (
      <EmptyState
        icon={<SearchX size={20} aria-hidden />}
        title={text.noMatchTitle}
        body={text.noMatchBody}
        actions={
          search ? <Button onClick={() => setSearch('')}>{text.clearSearch}</Button> : undefined
        }
      />
    );
  } else {
    body = (
      <ul
        aria-label={text.listLabel}
        className={cn(
          'mx-auto w-full max-w-7xl p-5',
          view === 'grid'
            ? 'grid grid-cols-[repeat(auto-fill,minmax(17rem,1fr))] content-start gap-4'
            : 'flex flex-col gap-2 self-start',
        )}
      >
        {visible.map((project) => (
          <ProjectCard
            key={project.id}
            project={project}
            view={view}
            onRequestDelete={setDeleting}
          />
        ))}
      </ul>
    );
  }

  return (
    <>
      <SectionHeader title={text.title} actions={newButton('sm')} />
      {loaded && !loadError && projects.length > 0 && (
        <div
          role="group"
          aria-label={text.toolbarLabel}
          className="flex shrink-0 flex-wrap items-center gap-3 border-b border-line bg-surface px-5 py-2.5"
        >
          <div className="relative min-w-48 flex-1 sm:max-w-sm">
            <Search
              size={15}
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-fg-faint"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label={text.searchLabel}
              placeholder={text.searchPlaceholder}
              className={cn(CONTROL, 'w-full pr-2 pl-8 placeholder:text-fg-faint')}
            />
          </div>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as ProjectSortId)}
            aria-label={text.sortLabel}
            className={cn(CONTROL, 'cursor-pointer px-2')}
          >
            {PROJECT_SORTS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
          <Checkbox
            label={text.showArchived}
            checked={showArchived}
            onChange={(e) => setShowArchived(e.target.checked)}
          />
          <div role="group" aria-label={text.viewLabel} className="ml-auto flex gap-1">
            <IconButton
              label={text.gridView}
              tooltipSide="bottom"
              icon={<LayoutGrid size={16} aria-hidden />}
              active={view === 'grid'}
              aria-pressed={view === 'grid'}
              onClick={() => setView('grid')}
            />
            <IconButton
              label={text.listView}
              tooltipSide="bottom"
              icon={<List size={16} aria-hidden />}
              active={view === 'list'}
              aria-pressed={view === 'list'}
              onClick={() => setView('list')}
            />
          </div>
        </div>
      )}
      <div className="flex flex-1 overflow-y-auto bg-bg">{body}</div>
      <CreateProjectDialog open={creating} onClose={() => setCreating(false)} />
      <DeleteProjectDialog project={deleting} onClose={() => setDeleting(null)} />
    </>
  );
}

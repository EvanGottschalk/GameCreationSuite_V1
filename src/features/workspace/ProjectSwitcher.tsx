'use client';

import { Settings2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { WORKSPACE_PROJECT_TEXT } from '@config/projects_config';
import { projectRoutes, ROUTES } from '@config/routes_config';
import { Menu, type MenuEntry } from '@/components/ui/Menu';
import { Tooltip } from '@/components/ui/Tooltip';
import { cn } from '@/lib/cn';
import type { Project } from '@/lib/schemas/project';
import { queryProjects } from '@/features/projects/projectQuery';
import { useProjectStore } from '@/features/projects/projectStore';

const text = WORKSPACE_PROJECT_TEXT;

/** Active project name (a menu to switch projects) and a link to its settings. */
export function ProjectSwitcher({ project }: { project: Project }) {
  const router = useRouter();
  const projects = useProjectStore((s) => s.projects);
  const others = queryProjects(projects, { search: '', sort: 'updated', showArchived: false });

  const entries: MenuEntry[] = [
    ...others.map<MenuEntry>((p) => ({
      kind: 'item',
      id: p.id,
      label: p.name,
      role: 'radio',
      checked: p.id === project.id,
      onSelect: () => router.push(projectRoutes.workspace(p.id)),
    })),
    { kind: 'separator', id: 'sep' },
    {
      kind: 'item',
      id: 'all',
      label: text.allProjects,
      onSelect: () => router.push(ROUTES.projects),
    },
  ];

  return (
    <div className="flex min-w-0 items-center gap-1">
      <span aria-hidden className="h-4 w-px bg-line" />
      <Menu
        label={text.switcherLabel}
        entries={entries}
        trigger={<span className="max-w-56 truncate text-fg">{project.name}</span>}
      />
      <Tooltip content={text.projectSettings} side="bottom">
        <Link
          href={projectRoutes.settings(project.id)}
          aria-label={text.projectSettings}
          className={cn(
            'inline-flex size-8 shrink-0 items-center justify-center rounded-control text-fg-muted',
            'transition-colors duration-fast hover:bg-surface-raised hover:text-fg',
          )}
        >
          <Settings2 size={16} aria-hidden className="shrink-0" />
        </Link>
      </Tooltip>
    </div>
  );
}

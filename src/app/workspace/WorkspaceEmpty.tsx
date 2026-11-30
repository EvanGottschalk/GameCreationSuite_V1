'use client';

import { FileQuestion, LayoutPanelLeft, Plus } from 'lucide-react';
import Link from 'next/link';
import { WORKSPACE_PROJECT_TEXT } from '@config/projects_config';
import { ROUTES } from '@config/routes_config';
import { EmptyState } from '@/components/shell/EmptyState';
import { Button, buttonClasses } from '@/components/ui/Button';

const text = WORKSPACE_PROJECT_TEXT;

export interface WorkspaceEmptyProps {
  /** 'none' = no project open yet; 'missing' = the link names a project that doesn't exist. */
  reason: 'none' | 'missing';
  onNewProject: () => void;
}

/** Shown in the Workspace instead of the dock when there is no project to open. */
export function WorkspaceEmpty({ reason, onNewProject }: WorkspaceEmptyProps) {
  const missing = reason === 'missing';
  return (
    <div className="flex flex-1 bg-bg">
      <EmptyState
        icon={
          missing ? (
            <FileQuestion size={20} aria-hidden />
          ) : (
            <LayoutPanelLeft size={20} aria-hidden />
          )
        }
        title={missing ? text.notFoundTitle : text.emptyTitle}
        body={missing ? text.notFoundBody : text.emptyBody}
        actions={
          <>
            <Link href={ROUTES.projects} className={buttonClasses('primary')}>
              {text.openProject}
            </Link>
            <Button icon={<Plus size={15} aria-hidden />} onClick={onNewProject}>
              {text.newProject}
            </Button>
          </>
        }
      />
    </div>
  );
}

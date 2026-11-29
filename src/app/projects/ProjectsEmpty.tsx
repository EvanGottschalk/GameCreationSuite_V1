'use client';

import { FolderKanban, Plus } from 'lucide-react';
import { COMING_SOON_TOAST, SECTION_TEXT } from '@config/ui_config';
import { Button, type ButtonSize } from '@/components/ui/Button';
import { EmptyState } from '@/components/shell/EmptyState';
import { toast } from '@/stores/toastStore';

const text = SECTION_TEXT.projects;

export function NewProjectButton({ size = 'md' }: { size?: ButtonSize }) {
  return (
    <Button
      variant="primary"
      size={size}
      icon={<Plus size={15} aria-hidden />}
      onClick={() => toast(COMING_SOON_TOAST)}
    >
      {text.primaryAction}
    </Button>
  );
}

/** Shown until Phase 3 adds real projects. */
export function ProjectsEmpty() {
  return (
    <div className="flex flex-1 bg-bg">
      <EmptyState
        icon={<FolderKanban size={20} aria-hidden />}
        title={text.emptyTitle}
        body={text.emptyBody}
        actions={<NewProjectButton />}
      />
    </div>
  );
}

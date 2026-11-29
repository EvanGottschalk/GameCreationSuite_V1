'use client';

import { LayoutPanelLeft, Plus } from 'lucide-react';
import Link from 'next/link';
import { ROUTES } from '@config/routes_config';
import { COMING_SOON_TOAST, SECTION_TEXT } from '@config/ui_config';
import { Button, buttonClasses } from '@/components/ui/Button';
import { EmptyState } from '@/components/shell/EmptyState';
import { toast } from '@/stores/toastStore';

const text = SECTION_TEXT.workspace;

/** Shown when no project is open (always, until Phase 3 adds projects). */
export function WorkspaceEmpty() {
  return (
    <div className="flex flex-1 bg-bg">
      <EmptyState
        icon={<LayoutPanelLeft size={20} aria-hidden />}
        title={text.emptyTitle}
        body={text.emptyBody}
        actions={
          <>
            <Link href={ROUTES.projects} className={buttonClasses('primary')}>
              {text.primaryAction}
            </Link>
            <Button icon={<Plus size={15} aria-hidden />} onClick={() => toast(COMING_SOON_TOAST)}>
              {text.secondaryAction}
            </Button>
          </>
        }
      />
    </div>
  );
}

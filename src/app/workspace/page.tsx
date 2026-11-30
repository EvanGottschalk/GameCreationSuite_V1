import type { Metadata } from 'next';
import { Suspense } from 'react';
import { SECTION_TEXT } from '@config/ui_config';
import { Workspace } from '@/features/workspace/Workspace';

export const metadata: Metadata = { title: SECTION_TEXT.workspace.title };

export default function WorkspacePage() {
  // The Workspace reads ?project= from the URL, which needs a Suspense boundary.
  return (
    <Suspense>
      <Workspace />
    </Suspense>
  );
}

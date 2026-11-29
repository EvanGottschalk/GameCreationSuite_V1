import type { Metadata } from 'next';
import { SECTION_TEXT } from '@config/ui_config';
import { Workspace } from '@/features/workspace/Workspace';

export const metadata: Metadata = { title: SECTION_TEXT.workspace.title };

export default function WorkspacePage() {
  return <Workspace />;
}

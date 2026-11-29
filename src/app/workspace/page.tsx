import type { Metadata } from 'next';
import { SECTION_TEXT } from '@config/ui_config';
import { SectionHeader } from '@/components/shell/SectionHeader';
import { WorkspaceEmpty } from './WorkspaceEmpty';

export const metadata: Metadata = { title: SECTION_TEXT.workspace.title };

export default function WorkspacePage() {
  return (
    <>
      <SectionHeader title={SECTION_TEXT.workspace.title} />
      <WorkspaceEmpty />
    </>
  );
}

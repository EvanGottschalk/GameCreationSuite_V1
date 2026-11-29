import type { Metadata } from 'next';
import { SECTION_TEXT } from '@config/ui_config';
import { SectionHeader } from '@/components/shell/SectionHeader';
import { NewProjectButton, ProjectsEmpty } from './ProjectsEmpty';

export const metadata: Metadata = { title: SECTION_TEXT.projects.title };

export default function ProjectsPage() {
  return (
    <>
      <SectionHeader title={SECTION_TEXT.projects.title} actions={<NewProjectButton size="sm" />} />
      <ProjectsEmpty />
    </>
  );
}

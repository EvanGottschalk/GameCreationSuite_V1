import type { Metadata } from 'next';
import { PROJECTS_TEXT } from '@config/projects_config';
import { ProjectsView } from '@/features/projects/ProjectsView';

export const metadata: Metadata = { title: PROJECTS_TEXT.title };

export default function ProjectsPage() {
  return <ProjectsView />;
}

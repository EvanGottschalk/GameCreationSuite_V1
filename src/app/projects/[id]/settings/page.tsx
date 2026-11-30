import type { Metadata } from 'next';
import { PROJECT_SETTINGS_TEXT } from '@config/projects_config';
import { ProjectSettingsView } from '@/features/projects/settings/ProjectSettingsView';

export const metadata: Metadata = { title: PROJECT_SETTINGS_TEXT.title };

export default async function ProjectSettingsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ProjectSettingsView id={id} />;
}

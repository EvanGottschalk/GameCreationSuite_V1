import type { Metadata } from 'next';
import { Suspense } from 'react';
import { APP_SETTINGS_TEXT } from '@config/app_settings_config';
import { SectionHeader } from '@/components/shell/SectionHeader';
import { SettingsView } from '@/features/settings/SettingsView';

export const metadata: Metadata = { title: APP_SETTINGS_TEXT.title };

// SettingsView reads ?section=, so it needs a Suspense boundary.
export default function SettingsPage() {
  return (
    <Suspense fallback={<SectionHeader title={APP_SETTINGS_TEXT.title} />}>
      <SettingsView />
    </Suspense>
  );
}

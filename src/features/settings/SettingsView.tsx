'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';
import {
  APP_SETTINGS_TEXT,
  DEFAULT_SETTINGS_SECTION,
  SETTINGS_SECTION_IDS,
  SETTINGS_SECTION_PARAM,
  type SettingsSectionId,
} from '@config/app_settings_config';
import { SectionHeader } from '@/components/shell/SectionHeader';
import { Tabs } from '@/components/ui/Tabs';
import { useAssetStore } from '@/features/assets/assetStore';
import { useProjectStore } from '@/features/projects/projectStore';
import { useLayoutStore } from '@/features/workspace/layoutStore';
import { useAppSettingsStore } from '@/stores/appSettingsStore';
import { AboutSection } from './AboutSection';
import { AppearanceSection } from './AppearanceSection';
import { ProvidersSection } from './ProvidersSection';
import { StorageSection } from './StorageSection';
import { WorkspaceSection } from './WorkspaceSection';

const text = APP_SETTINGS_TEXT;

const TAB_ITEMS = SETTINGS_SECTION_IDS.map((id) => ({ id, label: text.sections[id] }));

const PANELS: Record<SettingsSectionId, () => React.JSX.Element | null> = {
  appearance: AppearanceSection,
  workspace: WorkspaceSection,
  providers: ProvidersSection,
  storage: StorageSection,
  about: AboutSection,
};

function isSection(value: string | null): value is SettingsSectionId {
  return SETTINGS_SECTION_IDS.includes(value as SettingsSectionId);
}

/** App Settings (`/settings[?section=<id>]`). Every setting saves as soon as it changes. */
export function SettingsView() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const requested = params.get(SETTINGS_SECTION_PARAM);
  const section = isSection(requested) ? requested : DEFAULT_SETTINGS_SECTION;

  useEffect(() => {
    // The uiStore is rehydrated by UiSync; these stores are rehydrated where they're used.
    if (!useLayoutStore.getState().hydrated) void useLayoutStore.persist.rehydrate();
    if (!useAppSettingsStore.getState().hydrated) void useAppSettingsStore.persist.rehydrate();
    useProjectStore.getState().ensureLoaded();
    useAssetStore.getState().ensureLoaded();
  }, []);

  const select = (id: string) => {
    const next = new URLSearchParams(params);
    next.set(SETTINGS_SECTION_PARAM, id);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };

  return (
    <>
      <SectionHeader title={text.title} />
      <div className="flex-1 overflow-y-auto bg-bg">
        <div className="mx-auto flex max-w-3xl flex-col gap-6 px-6 py-6">
          <div className="flex flex-col gap-1">
            <p className="text-sm text-fg">{text.intro}</p>
            <p className="text-sm text-fg-muted">{text.projectSettingsHint}</p>
          </div>
          <Tabs label={text.sectionsLabel} items={TAB_ITEMS} value={section} onChange={select}>
            {(id) => {
              const Panel = PANELS[id as SettingsSectionId];
              return (
                <div className="pt-3">
                  <Panel />
                </div>
              );
            }}
          </Tabs>
        </div>
      </div>
    </>
  );
}

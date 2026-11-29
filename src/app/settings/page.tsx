import type { Metadata } from 'next';
import { SECTION_TEXT } from '@config/ui_config';
import { SectionHeader } from '@/components/shell/SectionHeader';
import { ThemeSwitcher } from '@/components/shell/ThemeSwitcher';

export const metadata: Metadata = { title: SECTION_TEXT.settings.title };

const text = SECTION_TEXT.settings;

export default function SettingsPage() {
  return (
    <>
      <SectionHeader title={text.title} />
      <div className="flex-1 overflow-y-auto bg-bg">
        <div className="mx-auto flex max-w-2xl flex-col gap-8 px-6 py-8">
          <p className="text-sm text-fg-muted">{text.intro}</p>
          <section aria-labelledby="settings-appearance" className="flex flex-col gap-4">
            <h2 id="settings-appearance" className="font-display text-base font-semibold text-fg">
              {text.appearanceTitle}
            </h2>
            <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-medium text-fg">{text.themeLabel}</p>
                <p className="text-sm text-fg-muted">{text.themeHelp}</p>
              </div>
              <ThemeSwitcher variant="full" />
            </div>
          </section>
        </div>
      </div>
    </>
  );
}

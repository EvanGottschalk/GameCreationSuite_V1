import type { Metadata } from 'next';
import { UI_KIT_TEXT } from '@config/ui_config';
import { SectionHeader } from '@/components/shell/SectionHeader';
import { UiKitGallery } from './UiKitGallery';

export const metadata: Metadata = { title: UI_KIT_TEXT.title };

/** Internal design-review page (not in the nav): every base component in one place. */
export default function UiKitPage() {
  return (
    <>
      <SectionHeader title={UI_KIT_TEXT.title} />
      <div className="flex-1 overflow-y-auto bg-bg">
        <UiKitGallery />
      </div>
    </>
  );
}

'use client';

import { Plus, Sparkles, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { UI_KIT_TEXT } from '@config/ui_config';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { SelectField, TextAreaField, TextField } from '@/components/ui/Field';
import { IconButton } from '@/components/ui/IconButton';
import { Modal } from '@/components/ui/Modal';
import { Tabs } from '@/components/ui/Tabs';
import { Tooltip } from '@/components/ui/Tooltip';
import { toast } from '@/stores/toastStore';

const { sections, samples } = UI_KIT_TEXT;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 border-t border-line pt-5">
      <h2 className="font-display text-base font-semibold text-fg">{title}</h2>
      {children}
    </section>
  );
}

export function UiKitGallery() {
  const [tab, setTab] = useState(samples.tabs[0]);
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8 px-6 py-8">
      <p className="text-sm text-fg-muted">{UI_KIT_TEXT.intro}</p>

      <Section title={sections.buttons}>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary">{samples.primary}</Button>
          <Button>{samples.secondary}</Button>
          <Button variant="ghost">{samples.ghost}</Button>
          <Button variant="signal" icon={<Sparkles size={15} aria-hidden />}>
            {samples.signal}
          </Button>
          <Button variant="danger" icon={<Trash2 size={15} aria-hidden />}>
            {samples.danger}
          </Button>
          <Button disabled>{samples.disabled}</Button>
          <IconButton label={samples.iconButton} icon={<Plus size={16} />} />
        </div>
      </Section>

      <Section title={sections.inputs}>
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            label={samples.inputLabel}
            placeholder={samples.inputPlaceholder}
            help={samples.inputHelp}
          />
          <TextField
            label={samples.inputErrorLabel}
            defaultValue={samples.inputErrorValue}
            error={samples.inputError}
          />
          <div className="sm:col-span-2">
            <TextAreaField
              label={samples.textareaLabel}
              placeholder={samples.textareaPlaceholder}
            />
          </div>
        </div>
      </Section>

      <Section title={sections.selection}>
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="flex flex-col gap-3">
            <Checkbox label={samples.checkboxA} defaultChecked />
            <Checkbox label={samples.checkboxB} defaultChecked />
            <Checkbox label={samples.checkboxC} />
          </div>
          <SelectField
            label={samples.selectLabel}
            options={samples.selectOptions.map((o) => ({ value: o, label: o }))}
          />
        </div>
      </Section>

      <Section title={sections.tabs}>
        <Tabs
          label={sections.tabs}
          value={tab}
          onChange={setTab}
          items={samples.tabs.map((t, i) => ({
            id: t,
            label: t,
            disabled: i === samples.tabs.length - 1,
            note: i === samples.tabs.length - 1 ? samples.tabsComingSoon : undefined,
          }))}
        >
          {(active) => (
            <p className="text-sm text-fg-muted">
              {samples.tabPanel} {active}
            </p>
          )}
        </Tabs>
      </Section>

      <Section title={sections.overlays}>
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => setModalOpen(true)}>{samples.openModal}</Button>
          <Tooltip content={samples.tooltipText}>
            <Button variant="ghost">{samples.tooltipTrigger}</Button>
          </Tooltip>
          <Button
            onClick={() =>
              toast({ title: samples.toastTitle, body: samples.toastBody, tone: 'success' })
            }
          >
            {samples.toastButton}
          </Button>
        </div>
        <Modal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title={samples.modalTitle}
          footer={
            <>
              <Button variant="ghost" onClick={() => setModalOpen(false)}>
                {samples.modalCancel}
              </Button>
              <Button variant="danger" onClick={() => setModalOpen(false)}>
                {samples.modalConfirm}
              </Button>
            </>
          }
        >
          {samples.modalBody}
        </Modal>
      </Section>
    </div>
  );
}

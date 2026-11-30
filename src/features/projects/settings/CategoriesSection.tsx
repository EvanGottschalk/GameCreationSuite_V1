'use client';

import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { BUILT_IN_CATEGORIES, CATEGORY_LIMITS } from '@config/asset_categories_config';
import { PROJECT_SETTINGS_TEXT } from '@config/projects_config';
import { Button } from '@/components/ui/Button';
import { TextAreaField, TextField } from '@/components/ui/Field';
import { IconButton } from '@/components/ui/IconButton';
import type { ProjectSettings } from '@/lib/schemas/project';
import { categoryLabelTaken, newCustomCategoryId, removeCustomCategory } from '../categories';

const text = PROJECT_SETTINGS_TEXT.categories;

export interface CustomCategoryErrors {
  label?: string;
  aiDescription?: string;
}

/** Problems with the draft's custom categories, by category id. Empty when all are valid. */
export function customCategoryErrors(settings: ProjectSettings) {
  const errors: Record<string, CustomCategoryErrors> = {};
  for (const c of settings.customCategories) {
    const e: CustomCategoryErrors = {};
    if (!c.label.trim()) e.label = text.labelRequired;
    else if (categoryLabelTaken(settings, c.label, c.id)) e.label = text.labelTaken;
    if (!c.aiDescription.trim()) e.aiDescription = text.aiRequired;
    if (e.label || e.aiDescription) errors[c.id] = e;
  }
  return errors;
}

interface Props {
  settings: ProjectSettings;
  onChange: (settings: ProjectSettings) => void;
}

function SubHeading({ children }: { children: string }) {
  return <h3 className="font-display text-sm font-semibold text-fg">{children}</h3>;
}

/** Project Settings → Categories: edit built-in descriptions and manage custom categories. */
export function CategoriesSection({ settings, onChange }: Props) {
  const [label, setLabel] = useState('');
  const [summary, setSummary] = useState('');
  const [ai, setAi] = useState('');
  const [addErrors, setAddErrors] = useState<CustomCategoryErrors>({});
  const errors = customCategoryErrors(settings);

  const setOverride = (id: string, value: string, fallback: string) => {
    const overrides = { ...settings.categoryOverrides };
    if (value.trim() === fallback.trim() || !value.trim()) delete overrides[id];
    else overrides[id] = value;
    onChange({ ...settings, categoryOverrides: overrides });
  };

  const updateCustom = (id: string, patch: Partial<ProjectSettings['customCategories'][number]>) =>
    onChange({
      ...settings,
      customCategories: settings.customCategories.map((c) =>
        c.id === id ? { ...c, ...patch } : c,
      ),
    });

  const add = () => {
    const e: CustomCategoryErrors = {};
    if (!label.trim()) e.label = text.labelRequired;
    else if (categoryLabelTaken(settings, label)) e.label = text.labelTaken;
    if (!ai.trim()) e.aiDescription = text.aiRequired;
    setAddErrors(e);
    if (e.label || e.aiDescription) return;
    onChange({
      ...settings,
      customCategories: [
        ...settings.customCategories,
        {
          id: newCustomCategoryId(),
          label: label.trim(),
          summary: summary.trim(),
          aiDescription: ai.trim(),
        },
      ],
    });
    setLabel('');
    setSummary('');
    setAi('');
  };

  return (
    <div className="flex flex-col gap-8">
      <p className="text-sm text-fg-muted">{text.intro}</p>

      <section className="flex flex-col gap-4">
        <SubHeading>{text.builtInHeading}</SubHeading>
        {BUILT_IN_CATEGORIES.map((c) => {
          const override = settings.categoryOverrides[c.id];
          return (
            <div
              key={c.id}
              data-category={c.id}
              className="flex flex-col gap-3 rounded-tile border border-line bg-surface p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="flex items-center gap-2 text-sm font-medium text-fg">
                    {c.label}
                    {override && (
                      <span className="rounded-input bg-accent-soft px-1.5 py-px text-xs text-accent">
                        {text.edited}
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-fg-muted">{c.summary}</p>
                </div>
                {override && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setOverride(c.id, '', c.aiDescription)}
                  >
                    {text.useDefault}
                  </Button>
                )}
              </div>
              <TextAreaField
                label={text.descriptionFor(c.label)}
                className="text-sm"
                value={override ?? c.aiDescription}
                maxLength={CATEGORY_LIMITS.aiDescriptionMax}
                rows={4}
                onChange={(e) => setOverride(c.id, e.target.value, c.aiDescription)}
              />
            </div>
          );
        })}
      </section>

      <section className="flex flex-col gap-4">
        <SubHeading>{text.customHeading}</SubHeading>
        {settings.customCategories.length === 0 && (
          <p className="text-sm text-fg-muted">{text.noCustom}</p>
        )}
        {settings.customCategories.map((c) => (
          <div
            key={c.id}
            data-category={c.id}
            className="flex flex-col gap-3 rounded-tile border border-line bg-surface p-4"
          >
            <div className="flex items-start gap-3">
              <div className="grid flex-1 gap-3 sm:grid-cols-2">
                <TextField
                  label={text.labelLabel}
                  value={c.label}
                  maxLength={CATEGORY_LIMITS.labelMax}
                  error={errors[c.id]?.label}
                  onChange={(e) => updateCustom(c.id, { label: e.target.value })}
                />
                <TextField
                  label={text.summaryLabel}
                  value={c.summary}
                  maxLength={CATEGORY_LIMITS.summaryMax}
                  onChange={(e) => updateCustom(c.id, { summary: e.target.value })}
                />
              </div>
              <IconButton
                className="mt-6"
                label={text.remove(c.label || text.labelLabel)}
                icon={<Trash2 size={15} aria-hidden />}
                onClick={() => onChange(removeCustomCategory(settings, c.id))}
              />
            </div>
            <TextAreaField
              label={text.aiLabel}
              value={c.aiDescription}
              maxLength={CATEGORY_LIMITS.aiDescriptionMax}
              rows={3}
              error={errors[c.id]?.aiDescription}
              onChange={(e) => updateCustom(c.id, { aiDescription: e.target.value })}
            />
          </div>
        ))}

        <div className="flex flex-col gap-3 rounded-tile border border-dashed border-line-strong p-4">
          <SubHeading>{text.addHeading}</SubHeading>
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField
              label={text.labelLabel}
              placeholder={text.labelPlaceholder}
              value={label}
              maxLength={CATEGORY_LIMITS.labelMax}
              error={addErrors.label}
              onChange={(e) => {
                setLabel(e.target.value);
                setAddErrors((x) => ({ ...x, label: undefined }));
              }}
            />
            <TextField
              label={text.summaryLabel}
              placeholder={text.summaryPlaceholder}
              value={summary}
              maxLength={CATEGORY_LIMITS.summaryMax}
              onChange={(e) => setSummary(e.target.value)}
            />
          </div>
          <TextAreaField
            label={text.aiLabel}
            placeholder={text.aiPlaceholder}
            value={ai}
            maxLength={CATEGORY_LIMITS.aiDescriptionMax}
            rows={3}
            error={addErrors.aiDescription}
            onChange={(e) => {
              setAi(e.target.value);
              setAddErrors((x) => ({ ...x, aiDescription: undefined }));
            }}
          />
          <div>
            <Button onClick={add}>{text.add}</Button>
          </div>
        </div>
      </section>
    </div>
  );
}

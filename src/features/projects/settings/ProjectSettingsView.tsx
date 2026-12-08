'use client';

import { ArrowLeft, FileQuestion } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import {
  GAME_TYPES,
  PLATFORM_DEFAULT_LABELS,
  PLATFORM_FOCUS_DEFAULTS,
} from '@config/game_platform_config';
import { OUTPUT_TYPES } from '@config/generation_config';
import {
  CREATE_PROJECT_TEXT,
  PROJECT_LIMITS,
  PROJECT_SETTINGS_TEXT,
  PROJECT_TOAST_TEXT,
} from '@config/projects_config';
import { PROJECT_SETTINGS_TAB_PARAM, projectRoutes, ROUTES } from '@config/routes_config';
import { EmptyState } from '@/components/shell/EmptyState';
import { LoadErrorState } from '@/components/shell/LoadErrorState';
import { Skeleton, SkeletonGroup } from '@/components/ui/Skeleton';
import { SectionHeader } from '@/components/shell/SectionHeader';
import { Button, buttonClasses } from '@/components/ui/Button';
import { ChoiceCards } from '@/components/ui/ChoiceCards';
import { SelectField, TextAreaField, TextField } from '@/components/ui/Field';
import { TagInput } from '@/components/ui/TagInput';
import { Tabs } from '@/components/ui/Tabs';
import { modelOptions, modelsFor, resolveModel } from '@/lib/models';
import type { Project } from '@/lib/schemas/project';
import { useAppSettingsStore } from '@/stores/appSettingsStore';
import { toast } from '@/stores/toastStore';
import { resolveCategories } from '../categories';
import { platformFocusOptions } from '../CreateProjectDialog';
import { useProjectStore } from '../projectStore';
import { CategoriesSection, customCategoryErrors } from './CategoriesSection';
import { GameProfilesSection } from './GameProfilesSection';
import { ExportSection } from '@/features/export/ExportSection';

const text = PROJECT_SETTINGS_TEXT;

type Draft = Pick<Project, 'name' | 'description' | 'tags' | 'platformFocus' | 'settings'>;
type TabId = keyof typeof text.tabs;

const toDraft = ({ name, description, tags, platformFocus, settings }: Project): Draft =>
  structuredClone({ name, description, tags, platformFocus, settings });

const TAB_ITEMS = (Object.keys(text.tabs) as TabId[]).map((id) => ({
  id,
  label: text.tabs[id],
}));

function Section({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-5">{children}</div>;
}

function Note({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-tile border border-line bg-surface px-4 py-3 text-sm text-fg-muted">
      {children}
    </p>
  );
}

function SettingsForm({ project }: { project: Project }) {
  const [draft, setDraft] = useState<Draft>(() => toDraft(project));
  const requestedTab = useSearchParams().get(PROJECT_SETTINGS_TAB_PARAM);
  const [tab, setTab] = useState<TabId>(() =>
    TAB_ITEMS.some((t) => t.id === requestedTab) ? (requestedTab as TabId) : 'general',
  );
  const [saving, setSaving] = useState(false);
  const [nameError, setNameError] = useState<string>();
  const appModels = useAppSettingsStore((s) => s.defaultModels);

  useEffect(() => {
    // The "App default" option names the model chosen in Settings.
    if (!useAppSettingsStore.getState().hydrated) void useAppSettingsStore.persist.rehydrate();
  }, []);

  const dirty = JSON.stringify(draft) !== JSON.stringify(toDraft(project));
  const categoryErrors = customCategoryErrors(draft.settings);
  const invalid = Object.keys(categoryErrors).length > 0;
  const gameType = GAME_TYPES.find((t) => t.id === project.gameType);
  const defaults = PLATFORM_FOCUS_DEFAULTS[draft.platformFocus];
  const labels = PLATFORM_DEFAULT_LABELS;

  const save = async () => {
    if (!draft.name.trim()) {
      setNameError(CREATE_PROJECT_TEXT.nameRequired);
      setTab('general');
      return;
    }
    setSaving(true);
    try {
      const saved = await useProjectStore.getState().update(project.id, {
        ...draft,
        name: draft.name.trim(),
        description: draft.description.trim(),
      });
      setDraft(toDraft(saved));
      toast({ title: PROJECT_TOAST_TEXT.saved, body: saved.name, tone: 'success' });
    } finally {
      setSaving(false);
    }
  };

  const panel = (id: string) => {
    if (id === 'general') {
      return (
        <Section>
          <TextField
            label={CREATE_PROJECT_TEXT.nameLabel}
            value={draft.name}
            maxLength={PROJECT_LIMITS.nameMax}
            error={nameError}
            onChange={(e) => {
              setDraft({ ...draft, name: e.target.value });
              setNameError(undefined);
            }}
          />
          <TextAreaField
            label={CREATE_PROJECT_TEXT.descriptionLabel}
            help={CREATE_PROJECT_TEXT.descriptionHelp}
            value={draft.description}
            maxLength={PROJECT_LIMITS.descriptionMax}
            rows={4}
            onChange={(e) => setDraft({ ...draft, description: e.target.value })}
          />
          <TagInput
            label={CREATE_PROJECT_TEXT.tagsLabel}
            placeholder={CREATE_PROJECT_TEXT.tagsPlaceholder}
            help={CREATE_PROJECT_TEXT.tagsHelp}
            value={draft.tags}
            onChange={(tags) => setDraft({ ...draft, tags })}
            maxTags={PROJECT_LIMITS.tagsMax}
            maxLength={PROJECT_LIMITS.tagMax}
          />
          <div className="flex flex-col gap-1">
            <p className="text-sm font-medium text-fg">{text.general.gameTypeLabel}</p>
            <p className="text-sm text-fg">
              {gameType?.label}{' '}
              <span className="text-fg-muted">{text.general.engine(gameType?.engine ?? '')}</span>
            </p>
            <p className="text-xs text-fg-muted">{text.general.gameTypeHelp}</p>
          </div>
        </Section>
      );
    }
    if (id === 'categories') {
      return (
        <CategoriesSection
          settings={draft.settings}
          onChange={(settings) => setDraft({ ...draft, settings })}
        />
      );
    }
    if (id === 'generation') {
      return (
        <Section>
          <SelectField
            label={text.generation.defaultCategoryLabel}
            help={text.generation.defaultCategoryHelp}
            value={draft.settings.defaultCategoryId}
            options={resolveCategories(draft.settings).map((c) => ({
              value: c.id,
              label: c.label,
            }))}
            onChange={(e) =>
              setDraft({
                ...draft,
                settings: { ...draft.settings, defaultCategoryId: e.target.value },
              })
            }
          />
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <h3 className="font-display text-sm font-semibold text-fg">
                {text.generation.modelsHeading}
              </h3>
              <p className="text-sm text-fg-muted">{text.generation.modelsHelp}</p>
            </div>
            {OUTPUT_TYPES.filter((t) => t.available).map((type) => {
              const appDefault = resolveModel(type.id, appModels);
              const overrides = draft.settings.modelOverrides;
              return (
                <SelectField
                  key={type.id}
                  label={text.generation.modelLabel(type.label)}
                  value={overrides[type.id] ?? ''}
                  className="sm:max-w-md"
                  options={[
                    { value: '', label: text.generation.appDefault(appDefault?.label ?? '') },
                    ...modelOptions(modelsFor(type.id)),
                  ]}
                  onChange={(e) => {
                    const next = { ...overrides };
                    if (e.target.value) next[type.id] = e.target.value;
                    else delete next[type.id];
                    setDraft({ ...draft, settings: { ...draft.settings, modelOverrides: next } });
                  }}
                />
              );
            })}
          </div>
        </Section>
      );
    }
    if (id === 'platforms') {
      return (
        <Section>
          <ChoiceCards
            label={text.platforms.focusLabel}
            options={platformFocusOptions}
            value={draft.platformFocus}
            onChange={(platformFocus) => setDraft({ ...draft, platformFocus })}
          />
          <div className="flex flex-col gap-2">
            <h3 className="font-display text-sm font-semibold text-fg">
              {text.platforms.defaultsHeading}
            </h3>
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 rounded-tile border border-line bg-surface px-4 py-3 text-sm">
              <dt className="text-fg-muted">{labels.previewOrder}</dt>
              <dd className="text-fg">{labels.values[defaults.previewOrder[0]]}</dd>
              <dt className="text-fg-muted">{labels.orientation}</dt>
              <dd className="text-fg">{labels.values[defaults.orientation]}</dd>
              <dt className="text-fg-muted">{labels.controls}</dt>
              <dd className="text-fg">{labels.values[defaults.controls]}</dd>
              <dt className="text-fg-muted">{labels.exportTargets}</dt>
              <dd className="text-fg">
                {defaults.exportTargets.map((t) => labels.values[t]).join(', ')}
              </dd>
            </dl>
          </div>
          <GameProfilesSection
            focus={draft.platformFocus}
            profiles={draft.settings.gameProfiles}
            onChange={(gameProfiles) =>
              setDraft({ ...draft, settings: { ...draft.settings, gameProfiles } })
            }
          />
          <Note>{text.platforms.later}</Note>
        </Section>
      );
    }
    return (
      <ExportSection
        project={{ ...project, ...draft }}
        onChange={(own) => setDraft({ ...draft, settings: { ...draft.settings, export: own } })}
      />
    );
  };

  return (
    <>
      <div className="flex-1 overflow-y-auto bg-bg">
        <div className="mx-auto flex max-w-3xl flex-col gap-6 px-6 py-6">
          <div className="flex flex-col gap-2">
            <Link
              href={ROUTES.projects}
              className="inline-flex w-fit items-center gap-1.5 text-sm text-fg-muted hover:text-fg"
            >
              <ArrowLeft size={14} aria-hidden />
              {text.back}
            </Link>
            <h2 className="font-display text-2xl font-semibold tracking-tight text-fg">
              {project.name}
            </h2>
          </div>
          <Tabs
            label={text.tabsLabel}
            items={TAB_ITEMS}
            value={tab}
            onChange={(id) => setTab(id as TabId)}
          >
            {(id) => <div className="pt-3">{panel(id)}</div>}
          </Tabs>
        </div>
      </div>
      {dirty && (
        <div
          role="region"
          aria-label={text.unsaved}
          className="flex shrink-0 items-center justify-end gap-3 border-t border-line bg-surface px-6 py-3"
        >
          <p className="mr-auto text-sm text-fg-muted">{text.unsaved}</p>
          <Button
            variant="ghost"
            onClick={() => {
              setDraft(toDraft(project));
              setNameError(undefined);
            }}
          >
            {text.discard}
          </Button>
          <Button variant="primary" onClick={save} disabled={saving || invalid}>
            {text.save}
          </Button>
        </div>
      )}
    </>
  );
}

/** Project Settings for one project (`/projects/<id>/settings`). */
export function ProjectSettingsView({ id }: { id: string }) {
  const loaded = useProjectStore((s) => s.loaded);
  const project = useProjectStore((s) => s.projects.find((p) => p.id === id));
  const loadError = useProjectStore((s) => s.error);

  useEffect(() => {
    useProjectStore.getState().ensureLoaded();
  }, []);

  return (
    <>
      <SectionHeader
        title={text.title}
        actions={
          project && (
            <Link
              href={projectRoutes.workspace(project.id)}
              className={buttonClasses('secondary', 'sm')}
            >
              {text.openInWorkspace}
            </Link>
          )
        }
      />
      {loadError && !project && (
        <LoadErrorState message={loadError} onRetry={() => useProjectStore.getState().load()} />
      )}
      {!loaded && !loadError && (
        <SkeletonGroup className="flex flex-1 flex-col gap-4 bg-bg p-5">
          <Skeleton className="h-9 w-80 max-w-full" />
          <Skeleton className="h-64 w-full max-w-3xl" />
        </SkeletonGroup>
      )}
      {loaded && !project && (
        <div className="flex flex-1 bg-bg">
          <EmptyState
            icon={<FileQuestion size={20} aria-hidden />}
            title={text.notFoundTitle}
            body={text.notFoundBody}
            actions={
              <Link href={ROUTES.projects} className={buttonClasses('primary')}>
                {text.notFoundAction}
              </Link>
            }
          />
        </div>
      )}
      {project && <SettingsForm key={project.id} project={project} />}
    </>
  );
}

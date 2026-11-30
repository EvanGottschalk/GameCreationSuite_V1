'use client';

import { Sparkles, X } from 'lucide-react';
import Link from 'next/link';
import { useId, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { selectionSummary } from '@config/assets_config';
import { COMING_SOON_LABEL } from '@config/game_platform_config';
import {
  ASPECT_RATIOS,
  GENERATION_LIMITS,
  GENERATION_PANEL_TEXT,
  OUTPUT_TYPES,
  type AspectRatioId,
  type OutputTypeId,
} from '@config/generation_config';
import { settingsRoute } from '@config/routes_config';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { TextAreaField } from '@/components/ui/Field';
import { IconButton } from '@/components/ui/IconButton';
import { InlineSelect } from '@/components/ui/InlineSelect';
import type { ModelInfo } from '@config/providers_config';
import { countByKind, NO_CATEGORY } from '@/features/assets/assetQuery';
import { AssetThumb } from '@/features/assets/AssetThumb';
import { categoryOptions } from '@/features/assets/hooks';
import type { ResolvedCategory } from '@/features/projects/categories';
import { modelsFor } from '@/lib/models';
import type { Asset } from '@/lib/schemas/asset';
import type { GenerationDraft } from '@/lib/schemas/generation';
import type { PreparedGeneration } from './prepareGeneration';

const text = GENERATION_PANEL_TEXT;

const OUTPUT_OPTIONS = OUTPUT_TYPES.map((t) => ({
  value: t.id,
  label: t.available ? t.label : `${t.label} (${COMING_SOON_LABEL})`,
  disabled: !t.available,
}));
const ASPECT_OPTIONS = ASPECT_RATIOS.map((a) => ({ value: a.id, label: a.label }));

function Control({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-xs text-fg-muted" aria-hidden>
        {label}
      </span>
      {children}
    </div>
  );
}

export interface ComposerProps {
  draft: GenerationDraft;
  model: ModelInfo | undefined;
  setDraft: (patch: Partial<GenerationDraft>) => void;
  categories: ResolvedCategory[];
  ticked: Asset[];
  basedOn: Asset | null;
  prepared: PreparedGeneration;
  /** Why Generate is blocked apart from the form (no key, too many running). */
  blocker: { message: string; showSettingsLink: boolean } | null;
  sending: boolean;
  onClearTicks: () => void;
  onGenerate: () => void;
}

/** The bottom of the Generation panel: references, settings, instructions, and Generate. */
export function GenerationComposer({
  draft,
  model,
  setDraft,
  categories,
  ticked,
  basedOn,
  prepared,
  blocker,
  sending,
  onClearTicks,
  onGenerate,
}: ComposerProps) {
  const [showPrompt, setShowPrompt] = useState(false);
  const promptId = useId();
  const statusId = useId();
  const problem = blocker?.message ?? prepared.problem;
  const canGenerate = !!prepared.body && !blocker && !sending;
  const models = modelsFor(draft.outputType);

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    if (canGenerate) onGenerate();
  };
  // Ctrl/⌘ + Enter in the instructions generates.
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submit();
  };

  return (
    <form
      aria-label={text.formLabel}
      onSubmit={submit}
      // Capped so the thread above always keeps some room; the form scrolls past that.
      className="@container flex max-h-[70%] shrink-0 flex-col gap-3 overflow-y-auto border-t border-line bg-surface px-3 py-3"
    >
      {basedOn && (
        <div className="flex items-center justify-between gap-2 rounded-control bg-accent-soft py-1 pr-1 pl-2.5 text-xs text-accent">
          <span className="truncate">{text.basedOn(basedOn.name)}</span>
          <IconButton
            label={text.clearBasedOn}
            icon={<X size={14} aria-hidden />}
            className="size-6"
            onClick={() => setDraft({ basedOnAssetId: null })}
          />
        </div>
      )}

      <section aria-label={text.referencesHeading} className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-fg-muted" aria-live="polite">
            <span className="font-medium text-fg">{text.referencesHeading}</span>{' '}
            {selectionSummary(countByKind(ticked))}
          </p>
          {ticked.length > 0 && (
            <Button size="sm" variant="ghost" className="h-6 px-2 text-xs" onClick={onClearTicks}>
              {text.clear}
            </Button>
          )}
        </div>
        {ticked.length > 0 ? (
          <ul className="flex gap-1.5 overflow-x-auto pb-1">
            {ticked.map((asset) => (
              <li key={asset.id} title={asset.name} className="shrink-0">
                <AssetThumb asset={asset} className="size-11 rounded-input border border-accent" />
                <span className="sr-only">{asset.name}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-fg-faint">{text.referencesHelp}</p>
        )}
      </section>

      <div className="grid grid-cols-2 gap-2 @xl:grid-cols-4">
        <Control label={text.categoryLabel}>
          <InlineSelect
            label={text.categoryLabel}
            value={draft.categoryId ?? NO_CATEGORY}
            options={categoryOptions(categories, NO_CATEGORY)}
            onChange={(e) =>
              setDraft({ categoryId: e.target.value === NO_CATEGORY ? null : e.target.value })
            }
          />
        </Control>
        <Control label={text.outputLabel}>
          <InlineSelect
            label={text.outputLabel}
            value={draft.outputType}
            options={OUTPUT_OPTIONS}
            onChange={(e) => setDraft({ outputType: e.target.value as OutputTypeId })}
          />
        </Control>
        <Control label={text.modelLabel}>
          <InlineSelect
            label={text.modelLabel}
            value={model?.id ?? ''}
            title={model?.description}
            options={models.map((m) => ({ value: m.id, label: m.label }))}
            onChange={(e) =>
              setDraft({ models: { ...draft.models, [draft.outputType]: e.target.value } })
            }
          />
        </Control>
        {model?.video ? (
          <Control label={text.durationLabel}>
            <InlineSelect
              label={text.durationLabel}
              value={String(
                model.video.durations.includes(draft.durationSeconds)
                  ? draft.durationSeconds
                  : model.video.durations[0],
              )}
              options={model.video.durations.map((s) => ({
                value: String(s),
                label: text.seconds(s),
              }))}
              onChange={(e) => setDraft({ durationSeconds: Number(e.target.value) })}
            />
          </Control>
        ) : (
          <Control label={text.aspectLabel}>
            <InlineSelect
              label={text.aspectLabel}
              value={draft.aspectRatio}
              options={ASPECT_OPTIONS}
              onChange={(e) => setDraft({ aspectRatio: e.target.value as AspectRatioId })}
            />
          </Control>
        )}
      </div>
      {model?.video && (
        <Checkbox
          label={text.loopLabel}
          checked={draft.loop}
          onChange={(e) => setDraft({ loop: e.target.checked })}
        />
      )}

      <TextAreaField
        label={text.messageLabel}
        placeholder={text.messagePlaceholder}
        rows={2}
        maxLength={GENERATION_LIMITS.messageMax}
        value={draft.message}
        onChange={(e) => setDraft({ message: e.target.value })}
        onKeyDown={onKeyDown}
      />

      <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-2">
        <div className="flex min-w-0 flex-1 basis-48 flex-col gap-1 text-xs">
          <div id={statusId} aria-live="polite" className="flex flex-col gap-1">
            {problem ? (
              <p className="text-warning">
                {problem}{' '}
                {blocker?.showSettingsLink && (
                  <Link href={settingsRoute('providers')} className="text-accent underline">
                    {text.openProviders}
                  </Link>
                )}
              </p>
            ) : (
              prepared.hints.map((hint) => (
                <p key={hint} className="text-fg-muted">
                  {hint}
                </p>
              ))
            )}
          </div>
          {prepared.preview && (
            <button
              type="button"
              aria-expanded={showPrompt}
              aria-controls={promptId}
              onClick={() => setShowPrompt((v) => !v)}
              className="w-fit text-accent hover:underline"
            >
              {showPrompt ? text.hidePrompt : text.showPrompt}
            </button>
          )}
        </div>
        <Button
          type="submit"
          variant="signal"
          icon={<Sparkles size={16} aria-hidden />}
          disabled={!canGenerate}
          aria-describedby={statusId}
        >
          {sending ? text.sending : text.generate}
        </Button>
      </div>

      {showPrompt && prepared.preview && (
        <div id={promptId} className="flex flex-col gap-1">
          <pre className="max-h-56 overflow-auto rounded-control bg-surface-sunken p-2.5 font-body text-xs leading-relaxed whitespace-pre-wrap text-fg-muted">
            {prepared.preview.prompt}
          </pre>
          {prepared.preview.shortened && (
            <p className="text-xs text-warning">{text.promptShortened}</p>
          )}
        </div>
      )}
    </form>
  );
}

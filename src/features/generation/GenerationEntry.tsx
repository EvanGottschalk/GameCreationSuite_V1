'use client';

import {
  BookmarkPlus,
  Check,
  Copy,
  ExternalLink,
  RefreshCw,
  Trash2,
  TriangleAlert,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { GENERATION_PANEL_TEXT, OUTPUT_TYPES } from '@config/generation_config';
import { PROMO_PANEL_TEXT, promoFormatById } from '@config/promo_config';
import { Button } from '@/components/ui/Button';
import { Pill } from '@/components/ui/Pill';
import { fileUrl } from '@/lib/files/fileClient';
import { findModel } from '@/lib/models';
import type { GenerationJob } from '@/lib/schemas/generation';
import { isActive } from './generationStore';

const text = GENERATION_PANEL_TEXT;
const promoText = PROMO_PANEL_TEXT;

/** The CSS aspect ratio a pending result reserves ("Model default" shows a square). */
const cssAspect = (id: GenerationJob['aspectRatio']) =>
  id === 'auto' ? '1 / 1' : id.replace(':', ' / ');

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return reduced;
}

function statusText(job: GenerationJob): string {
  if (job.status === 'submitting') return text.status.submitting;
  if (job.status === 'running') return text.status.running;
  return job.queuePosition !== undefined
    ? text.status.queuedAt(job.queuePosition)
    : text.status.queued;
}

export interface EntryActions {
  onSave: () => void;
  onUseAsReference: () => void;
  onOpen: () => void;
  onRegenerate: () => void;
  onDiscard: () => void;
}

/** One generation in the thread: what was asked, then the result (or its progress). */
export function GenerationEntry({
  job,
  subject,
  actions,
}: {
  job: GenerationJob;
  /** What it made: its category, promo type, or copy kind. */
  subject: string;
  actions: EntryActions;
}) {
  const reducedMotion = usePrefersReducedMotion();
  const outputLabel = OUTPUT_TYPES.find((t) => t.id === job.outputType)?.label ?? job.outputType;
  const modelLabel = findModel(job.modelId)?.label ?? job.modelId;
  const formatLabel = job.outputType !== 'text' ? promoFormatById(job.formatId)?.label : undefined;
  const saved = !!job.savedAssetId;
  const isText = job.outputType === 'text';
  const [copied, setCopied] = useState(false);
  const copyText = async () => {
    if (!job.outputText) return;
    await navigator.clipboard?.writeText(job.outputText).catch(() => undefined);
    setCopied(true);
  };

  return (
    <li data-job={job.id} data-status={job.status} className="flex flex-col gap-2">
      <div className="ml-auto flex max-w-[92%] flex-col gap-1.5 rounded-tile bg-accent-soft px-3 py-2">
        <p className="text-sm whitespace-pre-wrap text-fg">
          {job.message || <span className="text-fg-muted">{text.noMessage}</span>}
        </p>
        <div className="flex flex-wrap gap-1">
          <Pill>{subject}</Pill>
          {formatLabel ? <Pill>{formatLabel}</Pill> : !isText && <Pill>{outputLabel}</Pill>}
          <Pill>{modelLabel}</Pill>
          <Pill>{text.references(job.inputAssetIds.length)}</Pill>
        </div>
      </div>

      {isActive(job) && (
        <div
          role="status"
          style={isText ? undefined : { aspectRatio: cssAspect(job.aspectRatio) }}
          className="flex min-h-20 w-full max-w-64 flex-col items-center justify-center gap-2 rounded-tile border border-dashed border-line-strong bg-surface-sunken"
        >
          <span className="size-2 animate-pulse rounded-full bg-signal shadow-signal" aria-hidden />
          <p className="px-3 text-center text-xs text-fg-muted">{statusText(job)}</p>
        </div>
      )}

      {job.status === 'failed' && (
        <div className="flex max-w-md flex-col gap-2 rounded-tile border border-line bg-danger-soft px-3 py-2.5">
          <p className="flex items-start gap-2 text-sm text-fg">
            <TriangleAlert size={16} className="mt-0.5 shrink-0 text-danger" aria-hidden />
            <span>
              <span className="font-medium">{text.status.failed}. </span>
              {job.error}
            </span>
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              icon={<RefreshCw size={14} aria-hidden />}
              onClick={actions.onRegenerate}
            >
              {text.retry}
            </Button>
            <Button size="sm" variant="ghost" onClick={actions.onDiscard}>
              {text.remove}
            </Button>
          </div>
        </div>
      )}

      {job.status === 'succeeded' && (job.output || job.outputText) && (
        <div className="flex flex-col gap-2">
          {!job.output ? (
            <div
              aria-label={text.resultLabel(subject)}
              className="max-w-prose rounded-tile border border-line bg-surface-sunken px-3 py-2.5 text-sm leading-relaxed whitespace-pre-wrap text-fg"
            >
              {job.outputText}
            </div>
          ) : job.output.mimeType.startsWith('video/') ? (
            <video
              src={fileUrl(job.output.key)}
              aria-label={text.resultLabel(subject)}
              controls
              loop
              muted
              playsInline
              autoPlay={!reducedMotion}
              className="max-h-80 w-fit max-w-full rounded-tile border border-line bg-surface-sunken"
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- generated files from /api/files
            <img
              src={fileUrl(job.output.key)}
              alt={text.resultLabel(subject)}
              width={job.output.width}
              height={job.output.height}
              className="h-auto max-h-80 w-fit max-w-full rounded-tile border border-line bg-surface-sunken object-contain"
            />
          )}
          <div
            role="group"
            aria-label={text.resultActions}
            className="flex flex-wrap items-center gap-2"
          >
            {saved ? (
              <>
                <Pill tone="signal">
                  <Check size={12} aria-hidden />
                  {text.saved}
                </Pill>
                <Button
                  size="sm"
                  icon={<ExternalLink size={14} aria-hidden />}
                  onClick={actions.onOpen}
                >
                  {text.open}
                </Button>
              </>
            ) : (
              <Button
                size="sm"
                variant="primary"
                icon={<BookmarkPlus size={14} aria-hidden />}
                onClick={actions.onSave}
              >
                {text.save}
              </Button>
            )}
            <Button size="sm" onClick={actions.onUseAsReference}>
              {text.useAsReference}
            </Button>
            {isText && (
              <Button
                size="sm"
                variant="ghost"
                icon={<Copy size={14} aria-hidden />}
                onClick={() => void copyText()}
              >
                {copied ? promoText.copied : promoText.copy}
              </Button>
            )}
            <Button
              size="sm"
              variant="ghost"
              icon={<RefreshCw size={14} aria-hidden />}
              onClick={actions.onRegenerate}
            >
              {text.regenerate}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              icon={<Trash2 size={14} aria-hidden />}
              onClick={actions.onDiscard}
            >
              {saved ? text.remove : text.discard}
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}

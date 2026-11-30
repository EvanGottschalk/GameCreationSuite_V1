'use client';

import { Download, PenLine, Save } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ASSET_LIMITS } from '@config/assets_config';
import {
  AD_COMPOSER_TEXT,
  AD_DEFAULTS,
  AD_COMPOSER_TOAST_TEXT,
  AD_EXPORT_TYPES,
  AD_LAYOUTS,
  AD_TEXT_MAX,
  AD_THEMES,
  AD_THEME_IDS,
  DEFAULT_PROMO_TYPE_ID,
  PLATFORM_FOCUS_CTA,
  PLATFORM_FOCUS_PROMO_FORMAT,
  PROMO_FORMATS,
  promoFormatById,
  promoTypeById,
  type AdExportTypeId,
  type AdLayoutId,
  type AdThemeId,
  type PromoFormatId,
} from '@config/promo_config';
import { Button } from '@/components/ui/Button';
import { SelectField, TextField } from '@/components/ui/Field';
import { useAssetStore } from '@/features/assets/assetStore';
import { useSelectionStore } from '@/features/assets/selectionStore';
import { useProviderStatus } from '@/features/settings/useProviderStatus';
import { fileUrl, uploadFile } from '@/lib/files/fileClient';
import { writeCopy } from '@/lib/generation/generationClient';
import { resolveModel } from '@/lib/models';
import type { Asset } from '@/lib/schemas/asset';
import type { Project } from '@/lib/schemas/project';
import { useAppSettingsStore } from '@/stores/appSettingsStore';
import { toast } from '@/stores/toastStore';
import type { AdFonts } from './adLayout';
import { useAdComposerStore, type AdDraft } from './adComposerStore';
import { canvasBlob, downloadBlob, drawAd, loadAdFonts, loadImage } from './drawAd';

const text = AD_COMPOSER_TEXT;

const FORMAT_OPTIONS = PROMO_FORMATS.map((f) => ({ value: f.id, label: f.label }));
const LAYOUT_OPTIONS = AD_LAYOUTS.map((l) => ({ value: l.id, label: l.label }));
const THEME_OPTIONS = AD_THEME_IDS.map((id) => ({ value: id, label: AD_THEMES[id].label }));
const EXPORT_OPTIONS = AD_EXPORT_TYPES.map((t) => ({ value: t.id, label: t.label }));

function defaultAdDraft(project: Project): AdDraft {
  return {
    ...AD_DEFAULTS,
    formatId: PLATFORM_FOCUS_PROMO_FORMAT[project.platformFocus],
    headline: '',
    subline: '',
    cta: PLATFORM_FOCUS_CTA[project.platformFocus].slice(0, AD_TEXT_MAX.cta),
  };
}

/**
 * The Ad Composer (in the Preview panel): sharp headline, subline, and button text over a
 * generated image, laid out by a template and drawn at the format's export size. Exports PNG or
 * JPG, or saves the ad to the library as a Promotional asset made from the image.
 */
export function AdComposer({ asset, project }: { asset: Asset; project: Project }) {
  const stored = useAdComposerStore((s) => s.drafts[project.id]);
  const draft: AdDraft = { ...defaultAdDraft(project), ...stored };
  const setDraft = (patch: Partial<AdDraft>) =>
    useAdComposerStore.getState().setDraft(project.id, patch);
  const format = promoFormatById(draft.formatId)!;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [fonts, setFonts] = useState<AdFonts | null>(null);
  const [writing, setWriting] = useState(false);
  const [saving, setSaving] = useState(false);

  const { status } = useProviderStatus();
  const appModels = useAppSettingsStore((s) => s.defaultModels);
  const claudeReady = status.kind === 'ready' && !!status.data.providers.anthropic?.keyConfigured;

  useEffect(() => {
    let live = true;
    if (!asset.file) return;
    void Promise.all([loadImage(fileUrl(asset.file.key)), loadAdFonts()]).then(([img, f]) => {
      if (!live) return;
      setImage(img);
      setFonts(f);
    });
    return () => {
      live = false;
    };
  }, [asset.file]);

  // Redraw whenever anything changes.
  const { layoutId, themeId, headline, subline, cta } = draft;
  useEffect(() => {
    if (!image || !fonts || !canvasRef.current) return;
    drawAd(canvasRef.current, image, {
      width: format.width,
      height: format.height,
      layout: layoutId,
      theme: themeId,
      text: { headline, subline, cta },
      fonts,
    });
  }, [image, fonts, format.width, format.height, layoutId, themeId, headline, subline, cta]);

  const exportType = AD_EXPORT_TYPES.find((t) => t.id === draft.exportType)!;
  const fileName = `${text.fileName(asset.name, format.id)}.${exportType.id}`;

  const write = async () => {
    const model = resolveModel('text', project.settings.modelOverrides, appModels);
    if (!model || !asset.file) return;
    const promoType = promoTypeById(asset.promoType) ?? promoTypeById(DEFAULT_PROMO_TYPE_ID)!;
    setWriting(true);
    try {
      const res = await writeCopy({
        projectId: project.id,
        modelId: model.id,
        copyKindId: 'overlay',
        message: '',
        project: {
          name: project.name,
          description: project.description,
          gameType: project.gameType,
          platformFocus: project.platformFocus,
        },
        promo: {
          type: { label: promoType.label, description: promoType.aiDescription },
          format: { label: format.label, usedFor: format.usedFor },
          platform: null,
          cta: PLATFORM_FOCUS_CTA[project.platformFocus],
        },
        notes: [],
        images: [{ name: asset.name, description: asset.description, fileKey: asset.file.key }],
        videos: [],
      });
      if (res.ad) setDraft(res.ad);
    } catch (error) {
      toast({
        title: AD_COMPOSER_TOAST_TEXT.writeFailed,
        body: (error as Error).message,
        tone: 'danger',
      });
    } finally {
      setWriting(false);
    }
  };

  const blob = () => canvasBlob(canvasRef.current!, exportType.mimeType, exportType.quality);

  const exportAd = async () => {
    downloadBlob(await blob(), fileName);
    toast({ title: AD_COMPOSER_TOAST_TEXT.exported, body: fileName });
  };

  const save = async () => {
    setSaving(true);
    try {
      const file = new File([await blob()], fileName, { type: exportType.mimeType });
      const ref = await uploadFile(project.id, file);
      const saved = await useAssetStore.getState().addGenerated({
        projectId: project.id,
        name: text.savedName(asset.name).slice(0, ASSET_LIMITS.nameMax),
        description: text.savedDescription(headline, subline),
        purpose: 'promo',
        categoryId: null,
        promoType: asset.promoType ?? DEFAULT_PROMO_TYPE_ID,
        tags: asset.tags,
        kind: 'image',
        text: null,
        file: { ...ref, width: format.width, height: format.height },
        source: 'generated',
        lineage: { inputAssetIds: [asset.id] },
        onReferenceBoard: false,
        pinnedReferenceIds: [],
      });
      useSelectionStore.getState().focus(project.id, saved.id);
      toast({ title: AD_COMPOSER_TOAST_TEXT.saved, body: saved.name });
    } catch (error) {
      toast({
        title: AD_COMPOSER_TOAST_TEXT.saveFailed,
        body: (error as Error).message,
        tone: 'danger',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="@container flex h-full min-h-0 flex-col" data-ad-composer>
      <div className="flex min-h-0 flex-1 flex-col gap-3 @2xl:flex-row">
        {/* The canvas is drawn at full export size and scaled down to fit, keeping its shape. */}
        <div className="h-[min(60vh,32rem)] shrink-0 rounded-control bg-surface-sunken p-3 @2xl:h-auto @2xl:min-h-0 @2xl:flex-1">
          <canvas
            ref={canvasRef}
            role="img"
            aria-label={text.previewLabel(format.label)}
            width={format.width}
            height={format.height}
            className="size-full object-contain"
          />
        </div>
        <form
          aria-label={text.heading}
          onSubmit={(e) => e.preventDefault()}
          className="flex shrink-0 flex-col gap-3 @2xl:w-72 @2xl:overflow-y-auto"
        >
          <p className="text-xs text-fg-muted">{text.intro}</p>
          <div className="grid grid-cols-2 gap-2">
            <SelectField
              label={text.formatLabel}
              value={draft.formatId}
              options={FORMAT_OPTIONS}
              onChange={(e) => setDraft({ formatId: e.target.value as PromoFormatId })}
            />
            <SelectField
              label={text.layoutLabel}
              value={draft.layoutId}
              options={LAYOUT_OPTIONS}
              onChange={(e) => setDraft({ layoutId: e.target.value as AdLayoutId })}
            />
          </div>
          <SelectField
            label={text.themeLabel}
            value={draft.themeId}
            options={THEME_OPTIONS}
            onChange={(e) => setDraft({ themeId: e.target.value as AdThemeId })}
          />
          <TextField
            label={text.headlineLabel}
            value={draft.headline}
            maxLength={AD_TEXT_MAX.headline}
            onChange={(e) => setDraft({ headline: e.target.value })}
          />
          <TextField
            label={text.sublineLabel}
            value={draft.subline}
            maxLength={AD_TEXT_MAX.subline}
            onChange={(e) => setDraft({ subline: e.target.value })}
          />
          <TextField
            label={text.ctaLabel}
            value={draft.cta}
            placeholder={text.ctaPlaceholder}
            maxLength={AD_TEXT_MAX.cta}
            onChange={(e) => setDraft({ cta: e.target.value })}
          />
          <div className="flex flex-col gap-1">
            <Button
              icon={<PenLine size={16} aria-hidden />}
              disabled={!claudeReady || writing}
              onClick={() => void write()}
            >
              {writing ? text.writing : text.write}
            </Button>
            {status.kind === 'ready' && !claudeReady && (
              <p className="text-xs text-fg-muted">{text.noClaude}</p>
            )}
          </div>
          <div className="flex flex-wrap items-end gap-2 border-t border-line pt-3">
            <SelectField
              label={text.exportLabel}
              value={draft.exportType}
              options={EXPORT_OPTIONS}
              className="w-24"
              onChange={(e) => setDraft({ exportType: e.target.value as AdExportTypeId })}
            />
            <Button
              variant="primary"
              icon={<Download size={16} aria-hidden />}
              disabled={!image}
              onClick={() => void exportAd()}
            >
              {text.export}
            </Button>
            <Button
              icon={<Save size={16} aria-hidden />}
              disabled={!image || saving}
              onClick={() => void save()}
            >
              {saving ? text.saving : text.save}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

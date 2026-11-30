'use client';

import { RefreshCw } from 'lucide-react';
import { APP_SETTINGS_TEXT } from '@config/app_settings_config';
import { COMING_SOON_LABEL } from '@config/game_platform_config';
import { OUTPUT_TYPES } from '@config/generation_config';
import { PROVIDERS, type Provider } from '@config/providers_config';
import { Button } from '@/components/ui/Button';
import { SelectField } from '@/components/ui/Field';
import { maxReferenceImages, modelsFor, resolveModel } from '@/lib/models';
import { useAppSettingsStore } from '@/stores/appSettingsStore';
import { toast } from '@/stores/toastStore';
import { Pill, SettingGroup } from './SettingRow';
import { useProviderStatus, type ProviderStatusState } from './useProviderStatus';

const text = APP_SETTINGS_TEXT.providers;

type StatusState = ProviderStatusState;

function ProviderCard({ provider, status }: { provider: Provider; status: StatusState }) {
  let pill;
  let body: string;
  if (!provider.available) {
    pill = <Pill>{COMING_SOON_LABEL}</Pill>;
    body = text.comingSoonBody;
  } else if (status.kind === 'checking') {
    pill = <Pill>{text.checking}</Pill>;
    body = '';
  } else if (status.kind === 'error') {
    pill = <Pill tone="warning">{text.checkFailed}</Pill>;
    body = text.checkFailedBody;
  } else if (status.data.providers[provider.id]?.keyConfigured) {
    pill = (
      <Pill tone="signal">
        <span className="size-1.5 rounded-full bg-signal" aria-hidden />
        {text.keyFound}
      </Pill>
    );
    body = text.foundBody(provider.envKey);
  } else {
    pill = <Pill tone="warning">{text.keyMissing}</Pill>;
    body = `${text.missingBody(provider.envKey)} ${provider.keyHelp}`;
  }

  return (
    <li
      aria-label={provider.label}
      className="flex flex-col gap-1 border-t border-line pt-4 first:border-t-0 first:pt-0"
    >
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm font-medium text-fg">{provider.label}</p>
        <span role="status">{pill}</span>
      </div>
      <p className="text-sm text-fg-muted">{provider.purpose}</p>
      {body && <p className="text-sm text-fg-muted">{body}</p>}
    </li>
  );
}

/** Settings → AI providers: key status per provider and the default model per output type. */
export function ProvidersSection() {
  const { status, check } = useProviderStatus();
  const hydrated = useAppSettingsStore((s) => s.hydrated);
  const defaultModels = useAppSettingsStore((s) => s.defaultModels);

  return (
    <div className="flex flex-col gap-6">
      <SettingGroup
        help={text.keysNote}
        actions={
          <Button
            variant="ghost"
            size="sm"
            icon={<RefreshCw size={14} aria-hidden />}
            disabled={status.kind === 'checking'}
            onClick={() => void check()}
          >
            {text.checkAgain}
          </Button>
        }
      >
        <ul className="flex flex-col gap-4">
          {PROVIDERS.map((p) => (
            <ProviderCard key={p.id} provider={p} status={status} />
          ))}
        </ul>
      </SettingGroup>

      {hydrated && (
        <SettingGroup
          title={text.modelsHeading}
          help={text.modelsHelp}
          actions={
            <Button
              variant="ghost"
              size="sm"
              disabled={Object.keys(defaultModels).length === 0}
              onClick={() => {
                useAppSettingsStore.getState().resetDefaultModels();
                toast({ title: text.modelsReset });
              }}
            >
              {text.resetModels}
            </Button>
          }
        >
          {OUTPUT_TYPES.filter((t) => t.available).map((type) => {
            const models = modelsFor(type.id);
            const selected = resolveModel(type.id, defaultModels);
            const label = text.modelLabel(type.label);
            if (models.length === 0) {
              return (
                <SelectField
                  key={type.id}
                  label={label}
                  disabled
                  value=""
                  className="sm:max-w-md"
                  options={[{ value: '', label: text.noModels }]}
                />
              );
            }
            return (
              <SelectField
                key={type.id}
                label={label}
                help={[
                  selected?.description,
                  selected && maxReferenceImages(selected) > 0 && text.referencesSupported,
                ]
                  .filter(Boolean)
                  .join(' ')}
                value={selected?.id ?? ''}
                className="sm:max-w-md"
                options={models.map((m) => ({ value: m.id, label: m.label }))}
                onChange={(e) =>
                  useAppSettingsStore.getState().setDefaultModel(type.id, e.target.value)
                }
              />
            );
          })}
          <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4 text-sm text-fg-muted">
            {text.upcomingTypes}
            {OUTPUT_TYPES.filter((t) => !t.available).map((t) => (
              <Pill key={t.id}>{t.label}</Pill>
            ))}
            <Pill tone="accent">{COMING_SOON_LABEL}</Pill>
          </div>
        </SettingGroup>
      )}
    </div>
  );
}

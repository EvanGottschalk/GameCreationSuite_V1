import {
  ANDROID_APP_ID_PATTERN,
  CHECKLIST_TEXT as T,
  EXPORT_DEFAULTS,
  EXPORT_LIMITS,
  IOS_BUNDLE_ID_PATTERN,
  STORE_RULES,
  VERSION_PATTERN,
  type ExportTargetId,
} from '@config/export_config';
import type { Asset } from '@/lib/schemas/asset';
import type { ExportSettings } from '@/lib/schemas/project';

// The store-readiness checklist: for each target, what's ready, what to check, and what's missing.
// Pure, so every rule is unit-tested.

export type CheckStatus = 'pass' | 'warn' | 'fail';

export interface CheckItem {
  id: string;
  label: string;
  status: CheckStatus;
  /** Why it isn't passing, or what was found. */
  detail?: string;
}

const item = (id: string, label: string, status: CheckStatus, detail?: string): CheckItem => ({
  id,
  label,
  status,
  ...(detail ? { detail } : {}),
});

function size(asset: Asset | undefined) {
  const w = asset?.file?.width ?? 0;
  const h = asset?.file?.height ?? 0;
  return { w, h, min: Math.min(w, h) };
}

function iconCheck(icon: Asset | undefined): CheckItem {
  if (!icon?.file) return item('icon', T.icon.label, 'fail', T.icon.fix);
  const { w, h, min } = size(icon);
  if (w && h && w !== h) return item('icon', T.icon.label, 'warn', T.icon.notSquare);
  if (min && min < STORE_RULES.iconMinSide) {
    return item('icon', T.icon.label, 'warn', T.icon.small(min));
  }
  return item('icon', T.icon.label, 'pass');
}

function splashCheck(splash: Asset | undefined): CheckItem {
  if (!splash?.file) return item('splash', T.splash.label, 'warn', T.splash.fix);
  const { min } = size(splash);
  if (min && min < STORE_RULES.splashMinSide) {
    return item('splash', T.splash.label, 'warn', T.splash.small(min));
  }
  return item('splash', T.splash.label, 'pass');
}

function idCheck(
  id: string,
  label: string,
  value: string,
  pattern: RegExp,
  fix: string,
): CheckItem {
  if (!pattern.test(value) || value.length > EXPORT_LIMITS.idMax) {
    return item(id, label, 'fail', fix);
  }
  if (value.startsWith(`${EXPORT_DEFAULTS.idPrefix}.`)) return item(id, label, 'warn', T.ownDomain);
  return item(id, label, 'pass');
}

function isHttps(url: string): boolean {
  try {
    return new URL(url).protocol === 'https:';
  } catch {
    return false;
  }
}

/** Promotional images that are store screenshots (Store listing art, or captured). */
const storeImages = (assets: Asset[]) =>
  assets.filter(
    (a) => a.purpose === 'promo' && a.kind === 'image' && a.file?.width && a.file.height,
  );

export function iosScreenshots(assets: Asset[]): Asset[] {
  return storeImages(assets).filter((a) =>
    STORE_RULES.iosScreenshotSizes.some(
      (s) =>
        (a.file!.width === s.width && a.file!.height === s.height) ||
        (a.file!.width === s.height && a.file!.height === s.width),
    ),
  );
}

export function playScreenshots(assets: Asset[]): Asset[] {
  const r = STORE_RULES;
  return storeImages(assets).filter((a) => {
    if (a.promoType !== 'store_art') return false;
    const { w, h } = size(a);
    const lo = Math.min(w, h);
    const hi = Math.max(w, h);
    return (
      lo >= r.playScreenshotMinSide &&
      hi <= r.playScreenshotMaxSide &&
      hi / lo <= r.playScreenshotMaxRatio
    );
  });
}

export function featureGraphics(assets: Asset[]): Asset[] {
  const { width, height } = STORE_RULES.playFeatureGraphic;
  return storeImages(assets).filter((a) => a.file!.width === width && a.file!.height === height);
}

/** The checklist for each selected target, in EXPORT_TARGET_IDS order. */
export function storeChecklist(
  settings: ExportSettings,
  assets: Asset[],
): Partial<Record<ExportTargetId, CheckItem[]>> {
  const byId = new Map(assets.map((a) => [a.id, a]));
  const icon = settings.iconAssetId ? byId.get(settings.iconAssetId) : undefined;
  const splash = settings.splashAssetId ? byId.get(settings.splashAssetId) : undefined;
  const name = settings.appName.trim();
  const nameOk = !!name && name.length <= EXPORT_LIMITS.appNameMax;
  const nameCheck = nameOk
    ? item('name', T.appName.label, 'pass')
    : item('name', T.appName.label, 'fail', T.appName.fix);
  const versionOk = VERSION_PATTERN.test(settings.version) && settings.buildNumber > 0;
  const versionCheck = item(
    'version',
    T.version.label,
    versionOk ? 'pass' : 'fail',
    versionOk ? undefined : T.version.fix,
  );
  const privacy = isHttps(settings.privacyPolicyUrl)
    ? item('privacy', T.privacy.label, 'pass')
    : item('privacy', T.privacy.label, 'fail', T.privacy.fix);
  const permissions = item('permissions', T.permissions.label, 'pass', T.permissions.detail);

  const out: Partial<Record<ExportTargetId, CheckItem[]>> = {};
  if (settings.targets.includes('web')) {
    out.web = [
      nameOk
        ? item('name', T.pwaName.label, 'pass')
        : item('name', T.pwaName.label, 'fail', T.pwaName.fix),
      icon?.file
        ? item('icon', T.pwaIcon.label, 'pass')
        : item('icon', T.pwaIcon.label, 'fail', T.pwaIcon.fix),
      item('sw', T.serviceWorker.label, 'pass', T.serviceWorker.detail),
      item('https', T.https.label, 'warn', T.https.detail),
    ];
  }
  if (settings.targets.includes('ios')) {
    const shots = iosScreenshots(assets).length;
    out.ios = [
      nameCheck,
      idCheck(
        'bundleId',
        T.bundleId.label,
        settings.bundleId,
        IOS_BUNDLE_ID_PATTERN,
        T.bundleId.fix,
      ),
      versionCheck,
      iconCheck(icon),
      splashCheck(splash),
      privacy,
      permissions,
      shots >= STORE_RULES.iosScreenshotsMin
        ? item('screenshots', T.iosScreenshots.label, 'pass', T.iosScreenshots.count(shots))
        : item('screenshots', T.iosScreenshots.label, 'fail', T.iosScreenshots.fix),
    ];
  }
  if (settings.targets.includes('android')) {
    const shots = playScreenshots(assets).length;
    out.android = [
      nameCheck,
      idCheck('appId', T.appId.label, settings.applicationId, ANDROID_APP_ID_PATTERN, T.appId.fix),
      versionCheck,
      iconCheck(icon),
      splashCheck(splash),
      privacy,
      permissions,
      shots >= STORE_RULES.playScreenshotsMin
        ? item('screenshots', T.playScreenshots.label, 'pass', T.playScreenshots.count(shots))
        : item(
            'screenshots',
            T.playScreenshots.label,
            'fail',
            shots
              ? `${T.playScreenshots.count(shots)}. ${T.playScreenshots.fix}`
              : T.playScreenshots.fix,
          ),
      featureGraphics(assets).length
        ? item('featureGraphic', T.featureGraphic.label, 'pass')
        : item('featureGraphic', T.featureGraphic.label, 'fail', T.featureGraphic.fix),
    ];
  }
  return out;
}

/** The worst status in a list (for a target's summary). */
export function worstStatus(items: CheckItem[]): CheckStatus {
  return items.some((i) => i.status === 'fail')
    ? 'fail'
    : items.some((i) => i.status === 'warn')
      ? 'warn'
      : 'pass';
}

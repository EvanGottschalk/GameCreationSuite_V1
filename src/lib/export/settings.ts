import { EXPORT_DEFAULTS, EXPORT_LIMITS } from '@config/export_config';
import { PLATFORM_FOCUS_DEFAULTS } from '@config/game_platform_config';
import type { ExportSettings, Project } from '@/lib/schemas/project';

// A project's export details: what the user entered over sensible defaults. Pure.

/** "Neon Courier!" → "neoncourier" (letters and digits only, starting with a letter). */
export function idPart(name: string): string {
  const clean = name.toLowerCase().replace(/[^a-z0-9]/g, '');
  return /^[a-z]/.test(clean) ? clean : `app${clean}`;
}

/** The project's export settings, with defaults for anything not set. */
export function resolveExportSettings(
  project: Pick<Project, 'name' | 'platformFocus' | 'settings'>,
): ExportSettings {
  const own = project.settings.export ?? {};
  const id = `${EXPORT_DEFAULTS.idPrefix}.${idPart(project.name)}`;
  return {
    targets: own.targets ?? [...PLATFORM_FOCUS_DEFAULTS[project.platformFocus].exportTargets],
    appName: own.appName ?? project.name.slice(0, EXPORT_LIMITS.appNameMax),
    bundleId: own.bundleId ?? id,
    applicationId: own.applicationId ?? id,
    version: own.version ?? EXPORT_DEFAULTS.version,
    buildNumber: own.buildNumber ?? EXPORT_DEFAULTS.buildNumber,
    iconAssetId: own.iconAssetId ?? null,
    splashAssetId: own.splashAssetId ?? null,
    backgroundColor: own.backgroundColor ?? EXPORT_DEFAULTS.backgroundColor,
    privacyPolicyUrl: own.privacyPolicyUrl ?? '',
  };
}

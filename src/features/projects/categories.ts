import {
  BUILT_IN_CATEGORIES,
  CUSTOM_CATEGORY_ID_PREFIX,
  DEFAULT_CATEGORY_ID,
} from '@config/asset_categories_config';
import type { ProjectSettings } from '@/lib/schemas/project';

export interface ResolvedCategory {
  id: string;
  label: string;
  summary: string;
  /** The description the AI receives: the project's override, else the default. */
  aiDescription: string;
  builtIn: boolean;
  /** Built-in only: true when the project overrides the default description. */
  overridden: boolean;
}

/** Every category a project can use, built-in first, with project overrides applied. */
export function resolveCategories(settings: ProjectSettings): ResolvedCategory[] {
  const builtIn = BUILT_IN_CATEGORIES.map((c) => {
    const override = settings.categoryOverrides[c.id]?.trim();
    return {
      id: c.id,
      label: c.label,
      summary: c.summary,
      aiDescription: override || c.aiDescription,
      builtIn: true,
      overridden: !!override,
    };
  });
  const custom = settings.customCategories.map((c) => ({
    ...c,
    builtIn: false,
    overridden: false,
  }));
  return [...builtIn, ...custom];
}

/** True if `label` is already used by a category (ignoring case), apart from `ignoreId`. */
export function categoryLabelTaken(
  settings: ProjectSettings,
  label: string,
  ignoreId?: string,
): boolean {
  const wanted = label.trim().toLowerCase();
  return resolveCategories(settings).some(
    (c) => c.id !== ignoreId && c.label.toLowerCase() === wanted,
  );
}

export function newCustomCategoryId(): string {
  return `${CUSTOM_CATEGORY_ID_PREFIX}${crypto.randomUUID()}`;
}

/**
 * Removes a custom category. If it was the default, the default falls back to DEFAULT_CATEGORY_ID.
 */
export function removeCustomCategory(settings: ProjectSettings, id: string): ProjectSettings {
  return {
    ...settings,
    customCategories: settings.customCategories.filter((c) => c.id !== id),
    defaultCategoryId:
      settings.defaultCategoryId === id ? DEFAULT_CATEGORY_ID : settings.defaultCategoryId,
  };
}

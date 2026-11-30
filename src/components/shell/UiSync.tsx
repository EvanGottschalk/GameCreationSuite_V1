'use client';

import { useEffect } from 'react';
import {
  ACCENT_ATTRIBUTE,
  DENSITY_ATTRIBUTE,
  NAV_ATTRIBUTE,
  NAV_COLLAPSED_VALUE,
  SYSTEM_LIGHT_QUERY,
  THEME_ATTRIBUTE,
} from '@config/theme_config';
import { resolveTheme } from '@/lib/theme/resolveTheme';
import { useUiStore } from '@/stores/uiStore';

/**
 * Rehydrates persisted UI state after mount, then keeps <html> attributes in sync with it
 * (theme mode, accent intensity, density, nav collapsed). Until hydration finishes, the pre-paint script's attributes stand.
 * Renders nothing.
 */
export function UiSync() {
  const hydrated = useUiStore((s) => s.hydrated);
  const themePreference = useUiStore((s) => s.themePreference);
  const navCollapsed = useUiStore((s) => s.navCollapsed);
  const accentIntensity = useUiStore((s) => s.accentIntensity);
  const density = useUiStore((s) => s.density);

  useEffect(() => {
    void useUiStore.persist.rehydrate();
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const media = window.matchMedia(SYSTEM_LIGHT_QUERY);
    const apply = () =>
      document.documentElement.setAttribute(
        THEME_ATTRIBUTE,
        resolveTheme(themePreference, media.matches),
      );
    apply();
    if (themePreference !== 'system') return;
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [hydrated, themePreference]);

  useEffect(() => {
    if (!hydrated) return;
    const root = document.documentElement;
    root.setAttribute(ACCENT_ATTRIBUTE, accentIntensity);
    root.setAttribute(DENSITY_ATTRIBUTE, density);
  }, [hydrated, accentIntensity, density]);

  useEffect(() => {
    if (!hydrated) return;
    const root = document.documentElement;
    if (navCollapsed) root.setAttribute(NAV_ATTRIBUTE, NAV_COLLAPSED_VALUE);
    else root.removeAttribute(NAV_ATTRIBUTE);
  }, [hydrated, navCollapsed]);

  return null;
}

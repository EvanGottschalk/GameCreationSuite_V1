import {
  ACCENT_ATTRIBUTE,
  DEFAULT_ACCENT_INTENSITY,
  DEFAULT_DENSITY,
  DEFAULT_THEME_PREFERENCE,
  DENSITY_ATTRIBUTE,
  FALLBACK_THEME_MODE,
  NAV_ATTRIBUTE,
  NAV_COLLAPSED_VALUE,
  SYSTEM_LIGHT_QUERY,
  THEME_ATTRIBUTE,
  UI_STORAGE_KEY,
} from '@config/theme_config';

/**
 * Inline script that runs before first paint. It reads the persisted UI state and sets
 * `data-theme`, `data-accent`, `data-density`, and `data-nav` on <html>, so there's no flash of the
 * wrong theme, accent, density, or sidebar width. It mirrors the logic in
 * src/components/shell/UiSync.tsx.
 */
export function buildThemeInitScript(): string {
  const config = JSON.stringify({
    key: UI_STORAGE_KEY,
    themeAttr: THEME_ATTRIBUTE,
    accentAttr: ACCENT_ATTRIBUTE,
    densityAttr: DENSITY_ATTRIBUTE,
    navAttr: NAV_ATTRIBUTE,
    collapsed: NAV_COLLAPSED_VALUE,
    defaultPref: DEFAULT_THEME_PREFERENCE,
    defaultAccent: DEFAULT_ACCENT_INTENSITY,
    defaultDensity: DEFAULT_DENSITY,
    fallback: FALLBACK_THEME_MODE,
    lightQuery: SYSTEM_LIGHT_QUERY,
  });

  return `(function(){var c=${config};var d=document.documentElement;var s={};try{s=(JSON.parse(localStorage.getItem(c.key)||'{}').state)||{};}catch(e){}var p=s.themePreference||c.defaultPref;var m=p;if(p==='system'){try{m=window.matchMedia(c.lightQuery).matches?'light':'dark';}catch(e){m=c.fallback;}}d.setAttribute(c.themeAttr,m);d.setAttribute(c.accentAttr,s.accentIntensity||c.defaultAccent);d.setAttribute(c.densityAttr,s.density||c.defaultDensity);if(s.navCollapsed){d.setAttribute(c.navAttr,c.collapsed);}})();`;
}

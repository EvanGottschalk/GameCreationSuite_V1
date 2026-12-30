import {
  ACCENT_ATTRIBUTE,
  DEFAULT_ACCENT_INTENSITY,
  DEFAULT_DENSITY,
  DEFAULT_THEME_PREFERENCE,
  DENSITY_ATTRIBUTE,
  NAV_ATTRIBUTE,
  NAV_COLLAPSED_VALUE,
  THEME_ATTRIBUTE,
  THEME_PREFERENCES,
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
    themes: THEME_PREFERENCES,
  });

  // A saved theme that's no longer offered (e.g. "system") gets the default, as in uiStore.
  return `(function(){var c=${config};var d=document.documentElement;var s={};try{s=(JSON.parse(localStorage.getItem(c.key)||'{}').state)||{};}catch(e){}var m=c.themes.indexOf(s.themePreference)<0?c.defaultPref:s.themePreference;d.setAttribute(c.themeAttr,m);d.setAttribute(c.accentAttr,s.accentIntensity||c.defaultAccent);d.setAttribute(c.densityAttr,s.density||c.defaultDensity);if(s.navCollapsed){d.setAttribute(c.navAttr,c.collapsed);}})();`;
}

// Route paths and left-nav ordering. Used by src/components/shell/NavRail.tsx and src/app/page.tsx.

export const ROUTES = {
  home: '/',
  workspace: '/workspace',
  projects: '/projects',
  settings: '/settings',
  uiKit: '/ui-kit', // Internal component gallery for design review (not in the nav)
  play: '/play', // The running game, /play/<projectId> (Phase 7)
  unlock: '/unlock', // Password page for deployed sites (Phase 9, config/data_config.ts)
} as const;

// Pages shown without the nav rail (the running game fills the whole window).
export const BARE_ROUTE_PREFIXES = [`${ROUTES.play}/`, ROUTES.unlock];

// Query parameter that names the open project on /workspace.
export const PROJECT_QUERY_PARAM = 'project';

// Links that depend on a project. Used by src/features/projects/* and the Workspace header.
export const projectRoutes = {
  workspace: (id: string) => `${ROUTES.workspace}?${PROJECT_QUERY_PARAM}=${encodeURIComponent(id)}`,
  /** `tab` opens a Project Settings tab directly (e.g. 'categories' from the Category Guide). */
  settings: (id: string, tab?: string) =>
    `${ROUTES.projects}/${encodeURIComponent(id)}/settings` +
    (tab ? `?${PROJECT_SETTINGS_TAB_PARAM}=${encodeURIComponent(tab)}` : ''),
};

// Query parameter that picks the Project Settings tab.
export const PROJECT_SETTINGS_TAB_PARAM = 'tab';

// Query parameter that opens a section of /settings (ids: SETTINGS_SECTION_IDS in
// config/app_settings_config.ts).
export const SETTINGS_SECTION_PARAM = 'section';
export const settingsRoute = (section: string) =>
  `${ROUTES.settings}?${SETTINGS_SECTION_PARAM}=${encodeURIComponent(section)}`;

// Where `/` sends the user. Used by src/app/page.tsx.
export const DEFAULT_ROUTE = ROUTES.workspace;

// Icon keys map to lucide-react components in src/components/shell/navIcons.ts.
export type NavIconKey = 'workspace' | 'projects' | 'settings';

export interface NavItem {
  id: string;
  label: string;
  href: string;
  icon: NavIconKey;
}

// Main sections, in rail order. Costs & Revenue is added here after V1.
export const NAV_ITEMS: NavItem[] = [
  { id: 'workspace', label: 'Workspace', href: ROUTES.workspace, icon: 'workspace' },
  { id: 'projects', label: 'Projects', href: ROUTES.projects, icon: 'projects' },
  { id: 'settings', label: 'Settings', href: ROUTES.settings, icon: 'settings' },
];

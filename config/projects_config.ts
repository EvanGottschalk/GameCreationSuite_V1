// Projects: storage, limits, list options, and all text for the Projects section, Create Project,
// and Project Settings. Used by src/features/projects/* and src/lib/repositories/*.

// ─── Storage ───────────────────────────────────────────────────────────────────
// localStorage key that held the project list in Phases 3–8 (read once to move it to the database).
export const PROJECTS_STORAGE_KEY = 'gcs-projects';
// Bump when the stored shape changes. Stored data from other versions is ignored.
export const PROJECTS_STORAGE_VERSION = 1;
// localStorage key for the last project opened in the Workspace.
export const ACTIVE_PROJECT_STORAGE_KEY = 'gcs-active-project';

// ─── Limits ────────────────────────────────────────────────────────────────────
export const PROJECT_LIMITS = {
  nameMax: 60,
  descriptionMax: 600,
  tagMax: 24, // Characters per tag
  tagsMax: 12, // Tags per project
};

// ─── List options ──────────────────────────────────────────────────────────────
export const PROJECT_SORTS = [
  { id: 'updated', label: 'Last edited' },
  { id: 'created', label: 'Newest' },
  { id: 'name', label: 'Name (A–Z)' },
] as const;
export type ProjectSortId = (typeof PROJECT_SORTS)[number]['id'];
export const DEFAULT_PROJECT_SORT: ProjectSortId = 'updated';

export type ProjectViewMode = 'grid' | 'list';
export const DEFAULT_PROJECT_VIEW: ProjectViewMode = 'grid';
// Placeholder cards shown while the project list loads (Phase 10).
export const PROJECTS_SKELETON_CARDS = 6;

// Locale for "Edited 3 hours ago".
export const DATE_LOCALE = 'en';

// ─── Text: Projects section ────────────────────────────────────────────────────
export const PROJECTS_TEXT = {
  title: 'Projects',
  newProject: 'New project',
  toolbarLabel: 'Find projects',
  searchLabel: 'Search projects',
  searchPlaceholder: 'Search by name, description, or tag',
  sortLabel: 'Sort by',
  viewLabel: 'Layout',
  gridView: 'Grid view',
  listView: 'List view',
  showArchived: 'Show archived',
  listLabel: 'Your projects',
  emptyTitle: 'No projects yet',
  emptyBody:
    'Create your first game project. You can choose 2D or 3D and mobile first or web first.',
  noMatchTitle: 'No matching projects',
  noMatchBody: 'Try another search, or clear it to see every project.',
  clearSearch: 'Clear search',
  // Cards and rows
  edit: 'Edit',
  editLabel: (name: string) => `Edit ${name} in the Workspace`,
  moreActions: (name: string) => `More actions for ${name}`,
  settings: 'Project settings',
  duplicate: 'Duplicate',
  archive: 'Archive',
  unarchive: 'Restore from archive',
  delete: 'Delete…',
  archivedBadge: 'Archived',
  assetCount: (n: number) => (n === 0 ? 'No assets yet' : n === 1 ? '1 asset' : `${n} assets`),
  noDescription: 'No description',
  tagsLabel: 'Tags',
  edited: (when: string) => `Edited ${when}`,
  justNow: 'just now',
  duplicateName: (name: string) => `${name} copy`,
};

export const DELETE_PROJECT_TEXT = {
  title: (name: string) => `Delete “${name}”?`,
  body: 'This removes the project, its settings, and all of its assets and files. You can undo this for a few seconds.',
  confirm: 'Delete project',
  cancel: 'Keep project',
};

export const PROJECT_TOAST_TEXT = {
  created: 'Project created',
  duplicated: 'Project duplicated',
  archived: 'Project archived',
  archivedBody: 'Turn on “Show archived” to find it again.',
  unarchived: 'Project restored',
  deleted: 'Project deleted',
  saved: 'Project saved',
  loadFailed: 'Saved projects could not be read',
  loadFailedBody: 'Projects in an unknown format were skipped.',
};

// ─── Text: Create Project ──────────────────────────────────────────────────────
export const CREATE_PROJECT_TEXT = {
  title: 'New project',
  nameLabel: 'Project name',
  namePlaceholder: 'e.g. Neon Drift',
  nameRequired: 'Enter a project name.',
  descriptionLabel: 'Description',
  descriptionPlaceholder: 'What is the game about?',
  descriptionHelp: 'Used as context when generating assets and promotional material.',
  gameTypeLabel: 'Game type',
  platformLabel: 'Platform focus',
  platformHelp: 'You can change this later in project settings.',
  platformRequired: 'Choose mobile first or web first.',
  tagsLabel: 'Tags',
  tagsPlaceholder: 'e.g. racing',
  tagsHelp: 'Press Enter or a comma to add a tag.',
  submit: 'Create project',
  cancel: 'Cancel',
};

// Used by src/components/ui/TagInput.tsx.
export const TAG_INPUT_TEXT = {
  remove: (tag: string) => `Remove tag ${tag}`,
  limitReached: (max: number) => `Up to ${max} tags.`,
};

// ─── Text: Project Settings ────────────────────────────────────────────────────
export const PROJECT_SETTINGS_TEXT = {
  title: 'Project settings',
  back: 'All projects',
  openInWorkspace: 'Open in Workspace',
  notFoundTitle: 'Project not found',
  notFoundBody: 'It may have been deleted. Pick another project from the list.',
  notFoundAction: 'Go to projects',
  tabsLabel: 'Project settings sections',
  tabs: {
    general: 'General',
    categories: 'Categories',
    generation: 'Generation',
    platforms: 'Platforms',
    export: 'Export',
  },
  unsaved: 'Unsaved changes',
  save: 'Save changes',
  discard: 'Discard',
  general: {
    gameTypeLabel: 'Game type',
    gameTypeHelp: 'Chosen when the project was created.',
    engine: (engine: string) => `Built with ${engine}`,
  },
  categories: {
    intro:
      'Categories tell the AI what kind of asset it is making. Edit a description to change how this project’s assets are generated.',
    builtInHeading: 'Built-in categories',
    customHeading: 'Your categories',
    descriptionFor: (label: string) => `${label}: description for the AI`,
    edited: 'Edited',
    useDefault: 'Use default description',
    noCustom: 'No custom categories yet.',
    addHeading: 'Add a category',
    labelLabel: 'Name',
    labelPlaceholder: 'e.g. Vehicle',
    summaryLabel: 'Short description',
    summaryPlaceholder: 'Shown in the category list',
    aiLabel: 'Description for the AI',
    aiPlaceholder: 'Explain what this category is and how the AI should draw it.',
    add: 'Add category',
    remove: (label: string) => `Remove ${label}`,
    labelRequired: 'Enter a name.',
    labelTaken: 'A category with this name already exists.',
    aiRequired: 'Describe the category for the AI.',
  },
  generation: {
    defaultCategoryLabel: 'Default category',
    defaultCategoryHelp: 'Selected first in the Generation panel.',
    modelsHeading: 'Models',
    modelsHelp:
      'The model this project starts with for each output type. You can still switch models in the Generation panel.',
    modelLabel: (outputType: string) => `${outputType} model`,
    appDefault: (model: string) => `App default (${model})`,
  },
  platforms: {
    focusLabel: 'Platform focus',
    defaultsHeading: 'What this sets up',
    later: 'App name, bundle IDs, icons, and splash screens are set in the Export tab.',
  },
};

// ─── Text: Workspace project controls ──────────────────────────────────────────
export const WORKSPACE_PROJECT_TEXT = {
  switcherLabel: 'Switch project',
  allProjects: 'All projects',
  projectSettings: 'Project settings',
  emptyTitle: 'No project open',
  emptyBody: 'Open a project to arrange its panels here, or start a new one.',
  openProject: 'Open a project',
  newProject: 'New project',
  notFoundTitle: 'Project not found',
  notFoundBody: 'The link points to a project that no longer exists.',
};

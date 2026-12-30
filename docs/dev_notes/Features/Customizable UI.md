# Feature: Customizable UI

**Status:** In progress. Phase 1 (shell, nav, themes, primitives) and Phase 2 (docking panels, layout presets) done 2026-11-29. Phase 3 (Projects, Project Settings, Workspace project switcher) done 2026-11-29. Phase 4 (App Settings: theme, accent strength, density, layout management) done 2026-11-29. Phase 5 filled in the Reference Board, Asset Library, Preview, Inspector, and Category Guide panels (2026-11-29). Phase 6 filled in the Generation panel and Project Settings → Generation models (2026-11-30). Phase 10 added small-screen layouts, keyboard navigation, contrast checks, loading and error states, and Undo (2026-12-05).
**Source:** `App Initial Description.md` item 1

## Summary
An Adobe-style interface. A left nav column switches between app sections. The Workspace is built from dockable, resizable panels whose arrangement can be saved as presets. The look is clean, sleek, and futuristic, with green and purple accents and light and dark modes.

## Behavior
- **Left nav:** Workspace, Projects, Settings (Costs & Revenue is added after V1). Collapsible. A theme toggle sits at the bottom.
- **Workspace panels** (dockview) ✅: resize, rearrange, tab, split, float (tab right-click → Float), maximize, close, and reopen them from the Window menu.
- **Layout presets** ✅: built-in presets are Generate (factory default), Review, Minimal, Playtest, and Promote. User presets can be saved, loaded, updated, renamed, deleted, and set as default. The current layout auto-saves and is restored on reload. A "modified" marker shows when the layout differs from its preset, and Reset brings the preset back. Settings → Workspace ✅ sets the default layout and renames or deletes saved ones ("Manage layouts…" in the Layout menu opens it); Settings → Storage can reset all layouts.
- **Appearance** ✅ (Settings → Appearance): theme (Light / Dark; default Dark), accent strength (Subtle / Standard / Vivid), and density (Comfortable / Compact). Changes apply instantly and are restored before first paint on reload.
- **Projects** ✅: grid or list view with name, description, cover (the cover asset, or a monogram), tags, asset count, and last-edited time. Game type and Platform Focus aren't shown on the cards (they're in Project settings). Search, sort (last edited, newest, name), and a "Show archived" filter. **Clicking anywhere on a project** opens it in the Workspace. The card is one link (its name stretched over the card), so Tab, Enter, and "open in new tab" work too. The ⋯ menu has Project settings, Duplicate, Archive/Restore, and Delete (confirmed).
- **Create Project** ✅: name (required), description, game type (2D; 3D shown as Coming soon), Platform Focus (required, no default), and tags. Creating opens the project in the Workspace.
- **Workspace header** ✅: project switcher (name menu, plus "All projects") and a Project Settings button. `/workspace` without `?project=` opens the last project. With no project, it shows "No project open"; with an unknown id, "Project not found".
- **Project settings** ✅ (inside a project, `/projects/<id>/settings`): General (name, description, tags, game type shown read-only), Categories (edit each built-in category's AI description, add/edit/remove custom categories), Generation (default category; model per output type, or the app default), Platforms (Platform Focus and what it sets up), Export (Coming soon, Phase 8). Changes collect in a draft; a bottom bar offers Discard and Save changes.
- **App settings** (app-wide): Appearance, Workspace, AI Providers, Storage & Usage, About.
- **Small screens** ✅ (Phase 10): below 1024px the Workspace shows one panel at a time with a tab strip, and the dock layout is kept for wider windows. On phones the nav is a bottom bar.
- **Keyboard and accessibility** ✅ (Phase 10): a skip link, F6 / Shift+F6 to jump between the nav, header, and panel groups, visible focus rings everywhere, and colors checked for WCAG AA contrast in both themes.
- **Loading, errors, Undo** ✅ (Phase 10): placeholders while data loads, a clear message with Try again when the server can't be reached, toasts when saves fail (retried automatically), and Undo for deleting assets, projects, and layout presets and for discarding generation results.

## Implementation Notes
- Panel registry (`src/features/workspace/panelRegistry.tsx`) plus `config/panel_config.ts` (panel metadata, built-in presets as declarative steps, dock sizes and theme, all Workspace text). Theme tokens live in `config/theme_config.ts`.
- Layouts are stored in localStorage (`gcs-workspace`) in V1's early phases and move to the database in Phase 9. User presets are dockview JSON snapshots.
- See `App Software Architecture.md` §0 "Workspace" and "Projects" for the modules.
- Projects are stored behind `ProjectRepository` (localStorage key `gcs-projects` today, the database in Phase 9). Text and options live in `config/projects_config.ts`, `config/game_platform_config.ts`, and `config/asset_categories_config.ts`.
- Panels communicate only through shared Zustand stores.
- See `App UI Architecture.md` for the full navigation map.

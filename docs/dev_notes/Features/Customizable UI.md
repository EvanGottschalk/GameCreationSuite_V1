# Feature: Customizable UI

**Status:** In progress. Phase 1 (shell, nav, themes, primitives) built 2026-11-29. Phases 2–4 planned.
**Source:** `App Initial Description.md` item 1

## Summary
An Adobe-style interface. A left nav column switches between app sections. The Workspace is built from dockable, resizable panels whose arrangement can be saved as presets. The look is clean, sleek, and futuristic, with green and purple accents and light and dark modes.

## Behavior
- **Left nav:** Workspace, Projects, Settings (Costs & Revenue is added after V1). Collapsible. A theme toggle sits at the bottom.
- **Workspace panels** (dockview): resize, rearrange, tab, split, float, close, and reopen them from the Window menu.
- **Layout presets:** built-in presets are Generate, Review, Minimal, Playtest, and Promote. User presets can be saved, loaded, renamed, deleted, and set as default. The current layout auto-saves and is restored on reload.
- **Projects:** list or grid view with name, cover, tags, Platform Focus badge, asset counts, and updated date. **Edit** opens the project in the Workspace.
- **Project settings** (inside a project): General, Categories, Generation defaults, Platforms, Export.
- **App settings** (app-wide): Appearance, Workspace, AI Providers, Storage & Usage, About.

## Implementation Notes
- Panel registry plus `config/panel_config.ts`. Theme tokens live in `config/theme_config.ts`.
- Panels communicate only through shared Zustand stores.
- See `App UI Architecture.md` for the full navigation map.

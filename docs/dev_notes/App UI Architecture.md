# App UI Architecture

**Last updated:** 2026-11-28
**Status:** *Planned.* No UI has been built yet. This maps how every section, menu, and panel connects, based on `Plans/1 - Initial Development Plan.md`. Update it as the UI is built.

---

## 1. Top-Level Structure

```
┌────┬──────────────────────────────────────────────────────────────┐
│ N  │  Section content                                             │
│ a  │                                                              │
│ v  │  /workspace  → Workspace (docking panels)                    │
│ R  │  /projects   → Projects list                                 │
│ a  │  /settings   → App Settings                                  │
│ i  │                                                              │
│ l  │                                                              │
└────┴──────────────────────────────────────────────────────────────┘
```

- **NavRail** (left column, always visible, collapsible). Items in order: **Workspace**, **Projects**, **Settings**. A theme toggle (light/dark) sits at the bottom.
- `/` redirects to `/workspace`.
- Visual language: clean, sleek, futuristic. Green and purple accents. Light and dark mode. All tokens are in `config/theme_config.ts`.

## 2. Navigation Map

```
NavRail
 ├─ Workspace ──────────► /workspace[?project=<id>]
 │                          ├─ Workspace TopBar
 │                          │   ├─ Active project name + Project Switcher ──► switches ?project
 │                          │   ├─ "Project Settings" button ─────────────► /projects/<id>/settings
 │                          │   ├─ Window menu ─► open/close panel types
 │                          │   └─ Layout Preset menu ─► Load / Save As / Rename / Delete / Set Default / Reset
 │                          └─ Dock area (dockview panels, see §3)
 │
 ├─ Projects ───────────► /projects
 │                          ├─ Toolbar: Search · Sort · View (grid/list) · "New Project"
 │                          ├─ "New Project" ─► Create Project modal ─► (on create) /workspace?project=<new id>
 │                          └─ Project card/row (name, cover, tags, asset counts, updated date)
 │                               ├─ "Edit" ────────────► /workspace?project=<id>
 │                               └─ ⋯ menu: Project Settings ─► /projects/<id>/settings
 │                                          Duplicate · Archive · Delete (confirm modal)
 │
 │                        /projects/<id>/settings  (Project Settings — nested in a project)
 │                          ├─ General (name, description, cover, tags)
 │                          ├─ Categories (custom categories, AI-description overrides)
 │                          ├─ Generation defaults (default category, provider/model overrides)
 │                          └─ "Open in Workspace" ─► /workspace?project=<id>
 │
 └─ Settings ───────────► /settings  (App-wide)
                            ├─ Appearance (theme, accent intensity, density)
                            ├─ Workspace (default preset, manage saved presets)
                            ├─ AI Providers (fal.ai connection status, default model per output type)
                            ├─ Storage & Usage
                            └─ About
```

If the user opens **Workspace** with no active project, the dock area shows an empty state: "Open a project" (→ `/projects`) or "New Project" (→ Create Project modal).

## 3. Workspace Panels

Panels are registered in `panelRegistry`, and their metadata is in `config/panel_config.ts`. Any panel can be resized, docked as a tab, split, floated, or closed. The Window menu reopens closed panels.

| Panel | Purpose | Reads | Writes |
|---|---|---|---|
| **Reference Board** | Text snippets + uploaded images/videos, each with a **selection checkbox** and tags | assets (project) | `selectionStore`, assets (add/edit/tag) |
| **Generation** | Chat thread, **category dropdown** (Character / Item / Object / Setting + custom), **output type** (Image, Video loop; Sprite sheet, Rig animation shown disabled as "Coming Soon"), **model picker** (fal.ai models filtered by output type), selection summary, **Generate** button, job progress, result actions | `selectionStore`, categories, `generationStore` | jobs, new assets |
| **Asset Library** | All project assets, filterable by category/tag/kind/source | assets | selected asset (for Preview/Inspector) |
| **Preview** | Large view of the selected or newly generated asset | selected asset | — |
| **Inspector** | Metadata, tags, category, lineage, pinned references of the selected asset | selected asset | asset metadata |
| **Category Guide** | Lists categories and their AI-facing descriptions; edit project overrides | categories | project categories |

### Panel-to-panel data flow

```
Reference Board ──(checkbox selections)──► selectionStore ──► Generation panel
Generation panel ──(Generate)──► /api/generate ──► job ──► new Asset
New Asset ──► Asset Library (appears) ──(click)──► Preview + Inspector
Generation result actions:
   "Use as reference" ──► added to Reference Board and auto-selected
   "Save to library"  ──► Asset Library
Asset Library / Inspector "Pin as canonical reference" ──► auto-selected on future generations of that asset
Category Guide (edit description) ──► used by Generation panel's prompt context
```

Panels never call each other directly. All connections go through the shared stores (see `App Software Architecture.md` §6).

## 4. Layout Presets

- **Built-in presets** (defined in config):
  - **Generate**: Reference Board (left), Generation (center), Preview (right)
  - **Review**: Asset Library (left), Preview (center), Inspector (right)
  - **Minimal**: Generation only
- **User presets** are saved from the current layout via the Layout Preset menu. They can be managed there and in Settings → Workspace.
- The active layout auto-saves and is restored on reload.

## 5. Global UI Elements

- **Toasts**: job finished/failed, save confirmations, errors.
- **Modals**: Create Project, Confirm Delete, Save Preset As, Upload.
- **Theme**: toggled from the NavRail or Settings → Appearance. Applies instantly everywhere.

## 6. Responsive Behavior

Desktop-first. Below a breakpoint (value in config), the dock area collapses into a single-panel tabbed view, and the NavRail becomes icon-only or a bottom bar.

## 7. Change Log

- 2026-11-28: Initial planned UI map written (no UI built yet).
- 2026-11-28: Added the model picker, the Coming Soon output types, and the final category list.

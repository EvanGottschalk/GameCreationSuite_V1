# App UI Architecture

**Last updated:** 2026-12-29
**Status:** **Shell implemented (Phase 1):** NavRail, the three section routes, the theme switcher, and the base primitives. **Workspace panels and layout presets implemented (Phase 2)** with placeholder panel content. **Projects, Create Project, Project Settings, and the Workspace project switcher implemented (Phase 3).** **App Settings implemented (Phase 4).** **Reference Board, Asset Library, Preview, Inspector, Category Guide, and the Generation panel's reference summary implemented (Phase 5).** **Generation panel (game assets) implemented (Phase 6).** **Promotional mode and the Ad Composer implemented (Phase 6b).** **Device Preview, the /play game page, and Project Settings → Platforms → Game UI profiles implemented (Phase 7).** **Project Settings → Export (details, icon and splash, store checklist, web and native downloads) and Device Preview screenshot capture implemented (Phase 8).** This maps how every section, menu, and panel connects, based on `Plans/1 - Initial Development Plan.md`. Update it as the UI is built.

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

- **NavRail** (left column, always visible, collapsible) ✅. Items in order: **Workspace**, **Projects**, **Settings**.
  - Top: wordmark ("GameCreationSuite", or "GCS" when compact).
  - Active item: violet tile + a lit green-to-violet **signal bar** on its left edge (the shell's one bold element).
  - Bottom: compact **theme switcher** (Light / Dark) and the **collapse toggle**. The collapsed state is remembered across reloads.
  - Compact mode (icons only, with label bubbles on hover/focus) when collapsed **or** below the `md` breakpoint. The collapse toggle is hidden on small screens.
  - *After V1:* a **Costs & Revenue** item (`/costs-revenue`) will be added to the NavRail. It is not built in V1; see Plan 1 §9.
- Each section starts with a **SectionHeader** bar (title + right-aligned actions) the same height as the rail's wordmark row.
- `/` redirects to `/workspace` ✅.
- `/ui-kit` (internal, not in the nav) shows every primitive for design review.
- Visual language ✅: violet-tinted surfaces (never neutral black or cream). **Violet** = brand and selection (selected tiles, checked boxes, primary buttons, focus). **Green "signal"** = live/active/go only (active nav marker, the Generate button, success toasts). Type: **Sora** for titles and nav labels, **Instrument Sans** for everything else. Corner radii grow with container size (input 6 → control 8 → tile 10 → panel 12 → dialog 14). All tokens are in `config/theme_config.ts`.

### Placeholder behavior (until later phases)
- **Workspace** panels show placeholders: their icon, what they will do, and the phase that builds them.
- **Project cards** ✅ show the cover image chosen in the Inspector (else a monogram) and the asset count ("No assets yet" when empty).
- **Generation panel** works for game assets (Phase 6) and promotional materials (Phase 6b, toolbar switch). **Device Preview** runs the project's game (Phase 7). No panel is a placeholder any more.
- **/play/<projectId>** (Phase 7) is shown without the nav rail (`BARE_ROUTE_PREFIXES`, `AppChrome`), because the game fills the window.
- **Settings → AI providers** only reports whether each provider's keys are set on the server: fal.ai and Cloudflare Workers AI (which needs an account ID and a token). Keys are checked with the provider on the first generation. Anthropic is listed as Coming soon (Phase 6b). Every model picker (Generation panel, Settings, Project Settings) groups models by provider.

## 2. Navigation Map

```
NavRail
 ├─ Workspace ──────────► /workspace[?project=<id>]
 │                          ├─ Workspace header (SectionHeader)
 │                          │   ├─ Project switcher ✅ (project name menu: other projects · All projects) ──► ?project=<id>
 │                          │   ├─ Project Settings icon button ✅ ──────────► /projects/<id>/settings
 │                          │   │   (no ?project → last opened project; none → "No project open"; unknown id → "Project not found")
 │                          │   ├─ Layout menu ✅ ("Layout: <preset> [modified]")
 │                          │   │     Built-in presets · Your presets (radio; "Default" badge)
 │                          │   │     Save layout as… · Save changes to this preset* · Rename preset…* · Delete preset…*
 │                          │   │     Use as default · Reset to preset            (* user presets only)
 │                          │   │     Manage layouts… ─► /settings?section=workspace
 │                          │   └─ Window menu ✅ ─► show/hide each panel type (checkbox items)
 │                          └─ Dock area ✅ (dockview panels, see §3)
 │                                ├─ Tab right-click: Float · Maximize · Close Others · Close
 │                                └─ All panels closed ─► "All panels are closed" + "Reset layout"
 │
 ├─ Projects ✅ ─────────► /projects
 │                          ├─ Header: "New project"
 │                          ├─ Toolbar: Search · Sort (Last edited / Newest / Name) · Show archived · Grid/List
 │                          ├─ "New project" ─► Create Project modal
 │                          │     (name*, description, **Game type: 2D | 3D (Coming soon)**,
 │                          │      **Platform focus: Mobile first | Web first*** (no default), tags)
 │                          │     ─► (on create) /workspace?project=<new id>
 │                          ├─ Empty: "No projects yet" · No search match: "No matching projects" + Clear search
 │                          └─ Project card/row (cover, name, description, tags, "No assets yet", "Edited …")
 │                               ├─ Click anywhere on it ─► /workspace?project=<id>
 │                               └─ ⋯ menu: Project settings ─► /projects/<id>/settings
 │                                          Duplicate ("<name> copy") · Archive / Restore · Delete… (confirm modal)
 │
 │                        /projects/<id>/settings ✅ (Project Settings — nested in a project)
 │                          ├─ Header: "Open in Workspace" ─► /workspace?project=<id>; "All projects" back link
 │                          ├─ General (name, description, tags; game type read-only)
 │                          ├─ Categories (edit built-in AI descriptions / "Use default description";
 │                          │              add, edit, remove custom categories)
 │                          ├─ Generation (default category; model per output type ✅)
 │                          ├─ Platforms (Platform Focus + "What this sets up"; app name, bundle IDs, icon,
 │                          │            splash, UI profiles in Phase 8)
 │                          ├─ Export (Coming soon: Web/PWA · iOS · Android, store-readiness checklist, .zip)
 │                          └─ Save bar (appears with unsaved changes): Discard · Save changes
 │
 └─ Settings ✅ ────────► /settings[?section=<id>]  (App-wide; tabs; every change saves at once)
                            ├─ Appearance: Theme (Light / Dark) · Accent strength
                            │   (Subtle / Standard / Vivid) · Density (Comfortable / Compact) · live Preview ·
                            │   Reset appearance
                            ├─ Workspace: Default layout (select) · Your presets (rename ✎ / delete 🗑 dialogs) ·
                            │   Built-in list ("Default" / "In use" badges) · "Open Workspace"
                            ├─ AI providers: per provider key status (Key found / No key / Couldn't check;
                            │   Anthropic Coming soon) · Check again · Default model per output type
                            │   (Image, Video loop; Sprite sheet + Skeletal animation Coming soon) ·
                            │   Use recommended models
                            ├─ Storage (Phase 9): Saved in the database (projects + archived, assets,
                            │   saved layouts, panel state size, files and where they're kept: R2 or
                            │   this computer) · Usage in the last 24 hours (meters for generations,
                            │   Claude requests, uploads against daily limits) · Reset workspace
                            │   layouts… · Reset app settings…
                            └─ About: version, mode, where data lives, built with
```

✅ If the user opens **Workspace** with no active project, it shows an empty state: "Open a project" (→ `/projects`) or "New project" (→ Create Project modal).

## 3. Workspace Panels

Panels are registered in `panelRegistry`, and their metadata is in `config/panel_config.ts`. Any panel can be resized, docked as a tab, split, floated, or closed. The Window menu reopens closed panels; a reopened panel docks on the right edge. ✅ All seven panel types exist (Phase 2). ✅ Phase 5 built Reference Board, Asset Library, Preview, Inspector, and Category Guide, and the Generation panel's reference summary. ✅ Phase 6 built the Generation panel: a thread of results (newest at the bottom) above a form. Each thread entry shows the request (instructions, plus pills for category, output, model, and reference count) and then a pending tile ("Waiting in the queue…" / "Generating…"), an error with Try again / Remove, or the result with **Save to library**, **Use as reference**, **Regenerate**, and **Discard** (Remove once saved). The form has the ticked references strip with Clear, Category / Output (Coming soon types disabled) / Model / Shape (images) or Length (video), Seamless loop (video), Instructions (Ctrl/⌘+Enter generates), hints or the reason Generate is unavailable (with a link to Settings → AI providers when the selected model's provider isn't connected), **Generate** (the `signal` button), and Show prompt. A "New version of …" bar appears when regenerating. Panels get the open project from `WorkspaceProjectContext`.

**Built in Phase 5:**
- **Reference Board:** toolbar (Add note · Upload · All/Notes/Images/Videos); drag files onto the board to upload; cards with a checkbox (tick = use in the next generation, violet), thumbnail, name, category, and a ⋯ menu (Edit details · Remove from board · Delete…); footer "1 note, 2 images selected" · Select all (visible) · Clear. Clicking a card opens it in Preview and Inspector.
- **Asset Library:** search + Type / Category / Purpose / Source / Tag selects; grid with "on board" and "ticked" badges; count and Clear filters.
- **Preview:** the open image, video (controls, loop), or note.
- **Inspector:** name, note text, description (added to prompts), purpose, category, tags, "Use in the next generation", "Show on the Reference Board", "Use as project cover" (images), Delete asset…, details (type, source, size, dimensions, length, added), "Made from" lineage links.
- **Category Guide:** each category's summary and AI description (expandable), Built-in/Custom/Edited pills, asset counts, "Edit categories" → Project Settings → Categories.

**Dock look ✅:** groups are rounded panels (radius `panel`) separated by a small gap on the app background. The visible tab of the focused group uses the violet selection tile (`accent-soft`), like the NavRail; other visible tabs use `surface-raised`. Sashes light up violet on hover, and drop targets are violet-tinted. Floating panels get a raised border and shadow.

| Panel | Purpose | Reads | Writes |
|---|---|---|---|
| **Reference Board** | Text snippets + uploaded images/videos, each with a **selection checkbox** and tags | assets (project) | `selectionStore`, assets (add/edit/tag) |
| **Generation** | Chat thread, **purpose toggle** (Game Asset \| Promotional), then either the **category dropdown** (Character / Item / Object / Setting + custom) in Game Asset mode, or in Promotional mode the **promo type** (Image Ad, Commercial / Trailer, Social Post, Store Listing Art, Key Art / Poster, Ad Copy; Multi-scene trailer "Coming Soon") plus **format** (1:1, 4:5, 9:16, 16:9, store sizes), **output type** (Image, Video loop; Sprite sheet, Rig animation shown disabled as "Coming Soon"), **model picker** (fal.ai models filtered by output type), selection summary, **Generate** button, job progress, result actions | `selectionStore`, categories, `generationStore` | jobs, new assets |
| **Asset Library** | All project assets, filterable by purpose (Game / Promotional), category or promo type, tag, kind, and source | assets | selected asset (for Preview/Inspector) |
| **Preview** | Large view of the selected or newly generated asset. For promo images it opens the **Ad Composer**, which puts headline, tagline, and CTA text over the image using layout templates and exports PNG/JPG | selected asset, Ad Copy assets | new composed promo assets |
| **Inspector** | Metadata, tags, category, details, **Consistency** (pinned references; "Pin the ticked items"; Regenerate), and **Made from** (inputs, model, Show prompt) of the selected asset | selected asset | asset metadata, `selectionStore` and the Generation draft (Regenerate) |
| **Category Guide** | Lists categories and their AI-facing descriptions; edit project overrides | categories | project categories |
| **Device Preview** ✅ | Runs the game in an **on-screen smartphone** (device picker, rotate, reload) and an **on-screen desktop window** (window-size presets), both or one at a time (Both / Phone / Desktop). Frames always zoom to fit and show their scale. The default order follows Platform Focus; open in a new tab | project game manifest, UI profiles | "Capture store screenshots" (phone) → Promotional Store listing art → Export checklist |

*After V1:* a **Code** panel (AI gameplay coding): a chat with Claude plus a code view, connected to the Device Preview, which reloads whenever the code changes.

### Panel-to-panel data flow

```
Reference Board ──(checkbox selections)──► selectionStore ──► Generation panel
Generation panel ──(Generate)──► /api/generate ──► job ──► new Asset
New Asset ──► Asset Library (appears) ──(click)──► Preview + Inspector
Generation result actions:
   "Use as reference" ──► saved, added to Reference Board, and ticked
   "Save to library"  ──► Asset Library (opened in Preview + Inspector)
   "Regenerate"       ──► same request again, as a new entry
Inspector "Pin the ticked items" ──► ticked automatically when that asset is regenerated
Inspector "Regenerate" ──► ticks inputs + pins, sets category/output/model ──► Generation panel
Category Guide (edit description) ──► used by Generation panel's prompt context
New/changed Asset ──► game asset manifest rebuilt ──► Device Preview (phone + desktop) reloads
Project Settings → Platforms (UI profile edits) ──► Device Preview
Device Preview "Capture screenshot" ──► Project Settings → Export checklist
Reference Board (tick game Characters/Settings/…) ──► Generation (Promotional) ──► promo Asset
Promo image + Ad Copy ──► Preview → Ad Composer ──► composed ad (Asset Library, Promotional)
Store Listing Art ──► Project Settings → Export checklist
```

Panels never call each other directly. All connections go through the shared stores (see `App Software Architecture.md` §6).

## 4. Layout Presets

✅ Implemented in Phase 2.
- **Built-in presets** (defined in config):
  - **Generate** (factory default): Reference Board + Category Guide tab (left, 28%), Generation (center, 42%), Preview (right, 30%)
  - **Review**: Asset Library (left), Preview (center), Inspector (right)
  - **Minimal**: Generation only
  - **Playtest**: Device Preview (left, 72%), Asset Library over Inspector (right)
  - **Promote**: Reference Board, Generation (Promotional mode), Preview with Ad Composer
- **User presets** are saved from the current layout via the Layout menu. They can be managed there and in Settings → Workspace ✅ (default layout, rename, delete; Settings → Storage resets them all).
- The current layout auto-saves and is restored on reload. Switching presets replaces it.
- The Layout button shows **modified** when the layout differs from the active preset. Window resizes don't count. **Reset to preset** discards the changes.
- Deleting a preset leaves the dock as it is. If the deleted preset was the default, the default goes back to Generate.

## 5. Global UI Elements

- **Toasts**: job finished/failed, save confirmations, errors. Deletes and discards get an **Undo** button (Phase 10, §6b).
- **Modals**: Create Project, Confirm Delete, Save Preset As, Upload.
- **Theme**: toggled from the NavRail or Settings → Appearance. Applies instantly everywhere.
- **Accent strength and density** ✅ (Settings → Appearance) apply instantly everywhere and before first paint on reload (`data-accent` / `data-density` on `<html>`). Compact density tightens spacing, control heights, the section header, rail tiles, and dock tab bars; text size is unchanged.

## 6. Responsive Behavior

**The suite itself** is desktop-first. ✅ (Phase 10)
- **Below 1024px** (`COMPACT_WORKSPACE_QUERY`; phones and portrait tablets) the Workspace shows **one panel at a time**. A tab strip under the header lists every panel (Reference Board, Generation, Preview, Asset Library, Inspector, Device Preview, Category Guide), and Generation opens first. The chosen panel is remembered per browser. The Layout and Window menus are hidden, because layouts belong to the dock. The saved dock layout is kept, and widening the window brings it back.
- **Below 768px** (`md`) the NavRail is icon-only, as before.
- **Below 640px** (`sm`, phones) the NavRail becomes a **bottom tab bar** with a label under each icon. The signal bar runs along the top of the active tab. The theme switcher is then only in Settings → Appearance. The Workspace header hides its "Workspace" title (screen readers still get it), so the project name fits. Toasts sit above the bar and span the width.

## 6a. Keyboard & Accessibility ✅ (Phase 10)

- **Skip to content**: the first Tab stop on every page. It shows when focused and moves focus to the page content.
- **F6 / Shift+F6** move focus between regions: the nav, the section header, each Workspace panel group (onto its focused tab), and the page content. On small screens the regions are the panel tab strip and the panel. Arrow keys move between tabs inside a panel group or the tab strip. Enter opens a tab, and Delete closes it (in the dock).
- **Focus** is a 2px violet ring on every control, text fields and menu items included.
- **Contrast**: every text and UI color pair listed in `config/theme_config.ts` reaches WCAG AA in both themes and every accent strength. A unit test checks this.
- Toasts with an action (Undo) pause while the pointer is over them. Any toast pauses while it has keyboard focus.

## 6b. Loading, Errors & Undo ✅ (Phase 10)

- **Loading**: Projects, Workspace, and Project Settings show placeholder blocks while data loads. The Workspace waits for both projects and assets.
- **Can't reach the server**: those pages show "Couldn't load your projects", the reason, and **Try again**. If saved layouts and settings can't be read, one toast says that defaults are showing and changes won't be saved until a reload. If a save fails, one toast says it's being retried, and a "Changes saved" toast follows when it works.
- **Undo** (toast button, 8 seconds): deleting an asset (Inspector or Reference Board, after the confirm dialog), deleting a project (after the confirm dialog), deleting a layout preset (Layout menu or Settings → Workspace), and discarding or removing a Generation result. The item disappears at once and comes back in place on Undo. The delete becomes final when the toast closes or the page is closed.

**Games made with the suite** are fully responsive on both desktop and mobile. Each game has separate mobile and desktop UI profiles, which you can view in the Device Preview panel. See `App Software Architecture.md` §8b.

## 7. Change Log

- 2026-12-29: Projects page: a click anywhere on a project card or row opens it (the ⋯ menu still opens its menu). Removed the Edit button and the game type ("2D") and Platform Focus ("Mobile first") tags from cards and rows.

- 2026-12-07: The theme choice is Light or Dark (default Dark). "Match system" was removed from the NavRail switcher and Settings → Appearance. The browser tab shows the new logo: a game controller on a violet tile.

- 2026-12-05: Phase 10: single-panel Workspace below 1024px, a bottom nav bar on phones, the skip link, F6 region cycling, stronger focus rings, contrast fixes in the light theme, loading placeholders, "Couldn't load" states with Try again, save-failure toasts, and Undo for deletes and discards (see §6–6b).

- 2026-12-01: Phase 9: data is saved in the database, so every browser shows the same projects, layouts, and settings (appearance stays per browser). The first visit from a browser with older data shows a "Moved N projects…" toast. Settings → Storage shows what's saved, where files are kept, and today's usage against the limits. New `/unlock` page (no nav rail) asks for the site password when `APP_PASSWORD` is set.

- 2026-11-30: Cloudflare Workers AI added as a second provider: a card in Settings → AI providers, model pickers grouped by provider, and a per-provider "isn't connected" message in the Generation panel.
- 2026-11-30: Phase 6 built: the Generation panel (thread, composer, prompt preview, result actions), the Inspector's Consistency and expanded Made from sections, and Project Settings → Generation model choices.
- 2026-11-29: Phase 5 built: Reference Board, Asset Library, Preview, Inspector, Category Guide, the Generation panel's reference summary, Add note and Delete asset dialogs, project covers and asset counts on cards, and `?tab=` links into Project Settings.
- 2026-11-29: Phase 4 built: App Settings with Appearance (theme, accent strength, density, preview), Workspace (default layout, rename/delete saved layouts), AI providers (key status, default models), Storage (usage, resets), and About. "Manage layouts…" added to the Layout menu. Tabs scroll sideways on narrow screens.
- 2026-11-29: Phase 3 built: Projects grid/list with toolbar and card menus, Create Project modal, Project Settings (tabs + save bar), Workspace project switcher, Project Settings button, and empty/not-found states.
- 2026-11-29: Phase 2 built: dockview Workspace, seven placeholder panels, the Layout and Window menus in the Workspace header, user presets, the "modified" marker, the tab right-click menu, and the empty-dock state.
- 2026-11-29: Phase 1 built: NavRail (signal bar, compact mode, theme switcher, collapse), section headers and empty states, Settings → Appearance, `/ui-kit`.
- 2026-11-28: Initial planned UI map written (no UI built yet).
- 2026-11-28: Added the model picker, the Coming Soon output types, and the final category list.
- 2026-11-28: Added the Platform Focus choice, the Device Preview panel, the Playtest preset, and Project Settings → Platforms/Export. Noted the post-V1 Costs & Revenue nav item.
- 2026-11-28: Added Promotional mode to the Generation panel, the Ad Composer, the Promotional filter, and the Promote preset.
- 2026-11-28: Added the Game Type choice to Create Project. Noted the post-V1 Code panel.

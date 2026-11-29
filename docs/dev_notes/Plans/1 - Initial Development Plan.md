# 1 - Initial Development Plan

**Status:** Proposed — awaiting lead approval
**Created:** 2026-11-28
**Source of requirements:** `docs/dev_notes/App Description.md`

---

## 1. Goal

Build the first working version (V1) of GameCreationSuite: a web app with
1. An Adobe-style **customizable UI**: a left nav column (Workspace, Projects, Settings), and a Workspace made of resizable, rearrangeable, dockable panels whose layouts can be saved as presets. Light and dark mode, clean/sleek/futuristic look, green + purple accents.
2. An **Asset Generation Pipeline**: users collect text snippets and reference images/videos in a project, tick checkboxes to pick which ones feed a generation, pick an asset category (Item, Character, Setting, …) from a dropdown, and click **Generate**. The pipeline assembles the selected items plus the category's description into a prompt for a generative AI provider, then saves the result back into the project as a new asset.

## 2. Proposed Tech Stack

| Concern | Choice | Why |
|---|---|---|
| Framework | **Next.js (App Router) + TypeScript** | Fullstack in one repo (UI + API routes); matches the config conventions already in `config/EXAMPLE - *.ts` |
| Styling | **Tailwind CSS** with CSS variables for theme tokens | Light/dark mode via a `data-theme` attribute; every token value comes from `config/theme_config.ts` |
| Docking panels | **dockview** (React) | Adobe-like docking, tabs, splits, floating groups, and `toJSON()`/`fromJSON()` layout serialization, which gives us presets almost for free |
| Client state | **Zustand** | Small, typed stores for UI state, selection state, and the active project |
| Data validation | **Zod** | Shared schemas for API input/output and persisted layouts |
| Hosting | **Vercel** | Native Next.js hosting |
| Database | **PostgreSQL (Neon) + Prisma** | Projects, assets, categories, layout presets, generation jobs. Neon is serverless Postgres that works well with Vercel |
| File storage | **Cloudflare R2** (S3-compatible; local dev uses the filesystem behind the same `StorageService` interface) | Reference images/videos and generated outputs. No download (egress) fees |
| AI providers | **fal.ai** first, behind a provider adapter interface | fal.ai hosts many image and video models, so users can **choose a model** per generation. More providers can be added later as adapters |
| Accounts | **Single-user in V1** | No login. The data model leaves room to add accounts later |
| Testing | **Vitest** (unit) + **Playwright** (e2e) | |
| Lint/format | ESLint + Prettier | |

> Web3 is not part of the App Description, so V1 includes no Web3 work. The architecture leaves room for it (e.g., wallet auth or asset ownership) later.

## 3. Non-Negotiable Rules Applied to This Plan

- **Config paradigm:** every literal (strings, URLs, colors, sizes, flags, category descriptions, prompt templates, provider model IDs) goes in `config/*.ts`. Components import from config. The plan adds these config files (see §5).
- **No commits/pushes** by the agent.
- **Kill any localhost** process after testing.
- **Keep `docs/dev_notes` updated**: `App Software Architecture.md` and `App UI Architecture.md` are updated at the end of each phase.
- **`.env.example`**: created in Phase 0. Every new secret or environment value gets a placeholder and explanation there, and the lead is told about it.

## 4. Phased Roadmap

Each phase ends with a working, runnable app, updated docs, and a short check-in with the lead.

### Phase 0 — Project Scaffold
- Initialize Next.js + TypeScript + Tailwind + ESLint/Prettier in the repo root.
- Folder layout per `App Software Architecture.md` (`src/app`, `src/components`, `src/features/*`, `src/lib`, `src/server`, `config/`).
- Set up a `@config/*` path alias.
- Fill the existing empty config files: `site_metadata.ts` (app name, title, description) and `ui_config.ts`. Leave `external_links.ts` empty until a link is needed.
- Create `.env.example` with placeholders for `DATABASE_URL` (Neon), the R2 storage values, and `FAL_KEY`.
- Add Vitest and Playwright with one smoke test each.

**Done when:** `npm run dev` serves a blank app shell, and lint and tests pass.

### Phase 1 — App Shell, Theming & Navigation
- `AppShell` layout: left **NavRail** (Workspace, Projects, Settings icons + labels, collapsible) and a main content area.
- Routes: `/workspace`, `/projects`, `/settings`. `/` redirects to `/workspace`.
- Theme system: light/dark tokens in `config/theme_config.ts` (green + purple accents, surfaces, borders, glow effects for the futuristic feel). `ThemeProvider` saves the user's choice, follows the system preference by default, and avoids a flash of the wrong theme on load.
- Base UI primitives: Button, IconButton, Input, Textarea, Select/Dropdown, Checkbox, Tabs, Modal, Tooltip, Toast. All of their styling comes from config.

**Done when:** you can move between the three sections, the theme toggle works, and the look is approved by the lead.

### Phase 2 — Workspace Panel System & Layout Presets
- Add dockview to `/workspace`. Panels can be resized, rearranged, docked as tabs, split, floated, and closed or reopened.
- **Panel registry** (`src/features/workspace/panelRegistry.ts`): maps a panel type ID to its component, title, icon, and default size. Panel metadata lives in `config/panel_config.ts`.
- Initial panel types (placeholders at first, filled in later phases):
  - **Asset Library**: assets in the open project
  - **Reference Board**: text snippets + images/videos, each with a selection checkbox
  - **Generation**: chat/prompt input, category dropdown, Generate button, job status
  - **Preview**: large view of the selected or generated asset
  - **Inspector**: metadata and tags for the selected asset
  - **Category Guide**: shows/edits the description of each category
- **Layout presets:** save the current layout under a name, load it, rename it, delete it, set a default, and reset to the factory layout. Built-in presets are defined in config (e.g., "Generate", "Review", "Minimal"). User presets are stored in localStorage in this phase and move to the DB in Phase 7.
- "Window" menu (Adobe-style) in a Workspace toolbar to open or close panels and switch presets.

**Done when:** a custom layout survives a reload, and presets can be switched.

### Phase 3 — Projects Section
- Project model: name, description, cover image, genre/tags, created/updated dates, asset counts, project settings.
- `/projects`: list/grid view showing the name and key details, plus search, sort, and Create / Duplicate / Archive / Delete actions.
- **Edit** sets the project as active and opens it in `/workspace` (`/workspace?project=<id>`). The Workspace header shows the active project and has a project switcher.
- **Project Settings** (nested in the project; reachable from the project card menu and the Workspace header): name, description, default category, default AI provider/model overrides, and custom categories.
- Data starts in localStorage behind a `ProjectRepository` interface, so Phase 7 can swap in the DB without changing the UI.

**Done when:** you can create a project, edit it in the Workspace, and change its project settings.

### Phase 4 — App Settings Section
- `/settings` (app-wide, not per-project): Appearance (theme, accent intensity, UI density), Workspace (default preset, manage presets), AI Providers (enter keys and choose default models; keys are stored server-side only, see §6), Storage/usage, and About.
- Settings schema and defaults live in `config/app_settings_config.ts`.
- **AI Providers** section in V1: shows whether fal.ai is connected (via a server-side `FAL_KEY` check) and lets the user choose default models for each output type (image, video loop).

**Done when:** every setting saves, and appearance settings apply right away.

### Phase 5 — Asset Library, Categories & Reference Board
- **Asset model:** id, projectId, name, category, tags[], kind (`text` | `image` | `video` | `animation`), content/file reference, source (`uploaded` | `generated`), lineage (which inputs produced it), and timestamps.
- **Categories:** four built-in categories, each with a **description written for AI** that tells the model what the category means and how to treat it. The descriptions live in `config/asset_categories_config.ts`. Projects can add custom categories and override descriptions.
  - **Character**: the player, NPCs, and enemies.
  - **Item**: game assets that a player may collect, hold, and wear.
  - **Object**: game assets that exist in the game world.
  - **Setting**: areas within games or whole game worlds. Settings guide the creation of individual assets (e.g., a selected Setting gives context for a Character generation), and they are sometimes used as backdrops or backgrounds.
- **Reference Board panel:** add text snippets (paragraphs), upload images and videos, tag them, and tick a checkbox on any item to include it in the next generation. A selection summary shows, for example, "3 text · 3 images selected", with Clear and Select-all actions.
- **Asset Library panel:** filter by category, tag, kind, and source. Thumbnails and a detail view come from the Inspector and Preview panels.
- File uploads go through a `StorageService` interface: local filesystem in dev, S3-compatible later.

**Done when:** a project holds tagged text, image, and video items, and their selection state drives the Generation panel.

### Phase 6 — Asset Generation Pipeline
- **Prompt Builder** (server-side, pure function, unit tested): turns `{ category, categoryDescription, selectedTexts[], selectedImages[], selectedVideos[], chatMessage, projectContext }` into a provider-neutral `GenerationRequest`. Prompt templates live in `config/generation_config.ts`.
- **Provider adapters:** a `GenerationProvider` interface that handles reference images and returns job handles. The first adapter is **fal.ai** (using its queue API). Images come first. Short video loops follow once the image flow is stable. The fal.ai model catalog is kept in `config/providers_config.ts` (model ID, label, supported output types, whether it accepts reference images). `FAL_KEY` is kept in `.env`.
- **Model picker:** the Generation panel has a model dropdown, filtered by the chosen output type. Its default comes from project settings, then app settings, then config.
- **Output types:** Image and **Video loop** work in V1. **Sprite sheet**, **skeletal/rig animation**, and other animation formats appear in the output-type dropdown, disabled and marked **"Coming Soon"**. The list of output types and their availability flags lives in `config/generation_config.ts`.
- **Generation jobs:** `POST /api/generate` creates a job → the server calls the provider → status is reported by polling or SSE (queued → running → succeeded/failed) → the output is stored as a new Asset with lineage pointing to its inputs.
- **Generation panel UI:** chat-style thread (your prompt + results), category dropdown, output type (Image, Video loop, Coming Soon types), model picker, the selection summary from the Reference Board, a Generate button, a progress state, and actions on results (Save to library, Use as reference, Regenerate, Discard).
- **Consistency aids for characters:** "pin" canonical reference images for an asset so they are auto-selected whenever that asset is regenerated, and keep the category plus the asset's description in every prompt.

**Done when:** the example from the App Description works end to end. With 10 paragraphs and 10 images on the board, the user ticks 3 of each, picks "Item", clicks Generate, and gets a saved Item asset whose lineage lists the 6 inputs.

### Phase 7 — Persistence, Backend Hardening & Deployment
- Move the repositories from localStorage to Neon Postgres via Prisma (Projects, Assets, Categories, LayoutPresets, GenerationJobs, AppSettings).
- Use Cloudflare R2 for files, with signed upload and download URLs.
- Deploy to Vercel (preview and production environments).
- Stay single-user (no login). Multi-user accounts are out of scope for V1. The schema keeps an `ownerId`-ready shape so they can be added later.
- Add rate limiting and cost guards on generation endpoints. Never send provider keys to the client.

**Done when:** data survives a server restart and stays the same across browsers for the same user.

### Phase 8 — Polish & QA
- Responsive behavior. Desktop-first, because a docking UI isn't practical on phones. Small screens fall back to a single-panel tabbed view.
- Accessibility: keyboard navigation of panels and nav, focus states, contrast checks in both themes.
- Empty states, loading skeletons, error toasts, and undo for destructive actions.
- Playwright e2e for the core flows: create project → add references → generate → save; save/load layout presets.

## 5. Config Files to Be Added

| File | Contents |
|---|---|
| `config/site_metadata.ts` | App name, title, description, metadata |
| `config/ui_config.ts` | Shell sizes, nav items, spacing, animation durations, all UI strings |
| `config/theme_config.ts` | Light/dark color tokens (green/purple accents), radii, shadows, glows, fonts |
| `config/panel_config.ts` | Panel type metadata and built-in layout presets |
| `config/routes_config.ts` | Route paths and nav ordering |
| `config/asset_categories_config.ts` | Built-in categories + AI-facing descriptions |
| `config/generation_config.ts` | Prompt templates, output types, limits, polling intervals |
| `config/providers_config.ts` | Provider IDs, model IDs, endpoint base URLs |
| `config/app_settings_config.ts` | App settings schema defaults |
| `config/external_links.ts` | External URLs (docs, support) when needed |

## 6. Security & Data Notes

- AI provider API keys live only on the server (`.env`, later an encrypted DB column for per-user keys). The client never sees them.
- Uploaded files are checked for type and size (limits in config).
- Generation endpoints are rate-limited and capped per project/user to prevent runaway costs.

## 7. Decisions (answered by the lead, 2026-11-28)

1. **AI provider:** fal.ai first, because users should be able to choose from many models. More providers can be added later.
2. **Accounts:** single-user V1, with no login.
3. **Hosting:** Vercel + Neon (Postgres) + Cloudflare R2 (files).
4. **Animation:** every animation type is an option in the app. V1 ships **short video loops**. Sprite sheets, skeletal/rig data, and others are shown as **"Coming Soon"**.
5. **Docking library:** dockview.
6. **Built-in categories:** Character, Item, Object, and Setting (definitions in Phase 5).

## 8. Immediate Next Step

Start **Phase 0 — Project Scaffold** once the lead approves this plan.

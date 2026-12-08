# 1 - Initial Development Plan

**Status:** Approved by the lead (2026-11-28). In progress. Phases 0–9 approved. Phase 10 built (2026-12-05), awaiting the lead's review.
**Created:** 2026-11-28
**Source of requirements:** `docs/dev_notes/App Initial Description.md` (items 1–3. Item 4 is deferred to after V1; see §9)
**Updated:** 2026-11-28. Added item 3 (Full Mobile Native and Web App Functionality) as Phases 7–8. Recorded item 4 (Costs & Revenue) as post-V1 work. Recorded the game type (2D/3D per project) and AI gameplay coding (Claude, after V1) decisions. Added promotional materials (ads, commercials) to the Asset Generation Pipeline as Phase 6b.

---

## 1. Goal

Build the first working version (V1) of GameCreationSuite: a web app with
1. An Adobe-style **customizable UI**: a left nav column (Workspace, Projects, Settings), and a Workspace made of resizable, rearrangeable, dockable panels whose layouts can be saved as presets. Light and dark mode, clean/sleek/futuristic look, green + purple accents.
2. An **Asset Generation Pipeline**: users collect text snippets and reference images/videos in a project, tick checkboxes to pick which ones feed a generation, pick an asset category (Item, Character, Setting, …) from a dropdown, and click **Generate**. The pipeline assembles the selected items plus the category's description into a prompt for a generative AI provider, then saves the result back into the project as a new asset. The same pipeline also makes **promotional materials**, such as ads and commercials, which can combine text, images, and video. These reuse the game's own assets as references, so the marketing matches the game.
3. **Full mobile native and web app functionality for the games users make:** every game is responsive on desktop and mobile, with separate UI customizations for each. When creating a game, the user chooses **Mobile First** or **Web First**. Mobile-first games are built so they can be installed on iPhone and Android and submitted to the App Store and Google Play. For every game, the suite shows a **mobile version on an on-screen smartphone** and a **desktop version in an on-screen desktop window**.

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
| Text generation (promo copy) | **Claude API** (confirmed) | Ads need written copy (headlines, taglines, scripts, store descriptions). This is the same provider already chosen for AI gameplay coding |
| Accounts | **Single-user in V1** | No login. The data model leaves room to add accounts later |
| Game runtime (games users make) | **HTML5/web game templates**, one per game type: **2D → Phaser** (V1), **3D → Three.js or Babylon.js** (after V1; shown as "Coming Soon") | One web codebase runs in the desktop window preview, the smartphone preview, browsers, and inside native wrappers |
| Native mobile packaging | **Capacitor** | Wraps a web game into real iOS and Android projects that can be installed and submitted to the stores, with no second codebase |
| Installable web games | **PWA** (web app manifest + service worker) | Web-first games can still be installed to a home screen |
| Testing | **Vitest** (unit) + **Playwright** (e2e) | |
| Lint/format | ESLint + Prettier | |

> Web3 is not part of the App Initial Description, so V1 includes no Web3 work. The architecture leaves room for it (e.g., wallet auth or asset ownership) later.

## 3. Non-Negotiable Rules Applied to This Plan

- **Config paradigm:** every literal (strings, URLs, colors, sizes, flags, category descriptions, prompt templates, provider model IDs) goes in `config/*.ts`. Components import from config. The plan adds these config files (see §5).
- **No commits/pushes** by the agent.
- **Kill any localhost** process after testing.
- **Keep `docs/dev_notes` updated**: `App Software Architecture.md` and `App UI Architecture.md` are updated at the end of each phase.
- **`.env.example`**: created in Phase 0. Every new secret or environment value gets a placeholder and explanation there, and the lead is told about it.

## 4. Phased Roadmap

Each phase ends with a working, runnable app, updated docs, and a short check-in with the lead.

### Phase 0 — Project Scaffold ✅ Done (2026-11-28)
*Notes: no `@config/*` imports are used in tool configs (Vitest/Playwright import `./config/...` relatively). Added `config/dev_config.ts` for dev and test values. TypeScript is pinned to `~6.0.3` for typescript-eslint compatibility.*
- Initialize Next.js + TypeScript + Tailwind + ESLint/Prettier in the repo root.
- Folder layout per `App Software Architecture.md` (`src/app`, `src/components`, `src/features/*`, `src/lib`, `src/server`, `config/`).
- Set up a `@config/*` path alias.
- Fill the existing empty config files: `site_metadata.ts` (app name, title, description) and `ui_config.ts`. Leave `external_links.ts` empty until a link is needed.
- Create `.env.example` with placeholders for `DATABASE_URL` (Neon), the R2 storage values, and `FAL_KEY`.
- Add Vitest and Playwright with one smoke test each.

**Done when:** `npm run dev` serves a blank app shell, and lint and tests pass.

### Phase 1 — App Shell, Theming & Navigation ✅ Done (2026-11-29; look approved by the lead)
*Notes: Select is a styled native `<select>` for now; a custom dropdown can replace it if panels need richer options. An internal `/ui-kit` page shows every primitive. Fonts are Sora + Instrument Sans (next/font requires literals, so `src/app/fonts.ts` is a documented config exception).*
- `AppShell` layout: left **NavRail** (Workspace, Projects, Settings icons + labels, collapsible) and a main content area.
- Routes: `/workspace`, `/projects`, `/settings`. `/` redirects to `/workspace`.
- Theme system: light/dark tokens in `config/theme_config.ts` (green + purple accents, surfaces, borders, glow effects for the futuristic feel). `ThemeProvider` saves the user's choice, follows the system preference by default, and avoids a flash of the wrong theme on load.
- Base UI primitives: Button, IconButton, Input, Textarea, Select/Dropdown, Checkbox, Tabs, Modal, Tooltip, Toast. All of their styling comes from config.

**Done when:** you can move between the three sections, the theme toggle works, and the look is approved by the lead.

### Phase 2 — Workspace Panel System & Layout Presets ✅ Done (2026-11-29; approved by the lead)
*Notes: Uses `dockview-react` 8.x. The registry is `panelRegistry.tsx` (components only; titles, icons, and min sizes live in config). A **Device Preview** placeholder was added now so the Playtest preset works; its content comes in Phase 7. Presets live in the Workspace header as a **Layout** menu next to the **Window** menu. Extras: "Save changes to this preset" for user presets, a "modified" marker when the layout differs from its preset (ignoring window resizes), and a tab right-click menu (Float, Maximize, Close Others, Close). "Reset" reloads the active preset; with every panel closed, the dock offers "Reset layout". The "no project open" gate moves to Phase 3, when projects exist. `src/app/workspace/WorkspaceEmpty.tsx` is kept for it.*
- Add dockview to `/workspace`. Panels can be resized, rearranged, docked as tabs, split, floated, and closed or reopened.
- **Panel registry** (`src/features/workspace/panelRegistry.ts`): maps a panel type ID to its component, title, icon, and default size. Panel metadata lives in `config/panel_config.ts`.
- Initial panel types (placeholders at first, filled in later phases):
  - **Asset Library**: assets in the open project
  - **Reference Board**: text snippets + images/videos, each with a selection checkbox
  - **Generation**: chat/prompt input, category dropdown, Generate button, job status
  - **Preview**: large view of the selected or generated asset
  - **Inspector**: metadata and tags for the selected asset
  - **Category Guide**: shows/edits the description of each category
- **Layout presets:** save the current layout under a name, load it, rename it, delete it, set a default, and reset to the factory layout. Built-in presets are defined in config (e.g., "Generate", "Review", "Minimal"). User presets are stored in localStorage in this phase and move to the DB in Phase 9.
- "Window" menu (Adobe-style) in a Workspace toolbar to open or close panels and switch presets.

**Done when:** a custom layout survives a reload, and presets can be switched.

### Phase 3 — Projects Section ✅ Done (2026-11-29; approved by the lead)
*Notes: Data is validated with **zod** (`src/lib/schemas/project.ts`) and stored by `localProjectRepository` behind the `ProjectRepository` interface. Unreadable stored entries are skipped (with a toast) but kept, never deleted. **Cover image:** a monogram placeholder until assets exist; choosing a cover asset comes with Phase 5 (`coverAssetId` is already on the model). **Asset counts:** "No assets yet" until Phase 5. **Categories** config (`config/asset_categories_config.ts`, with the AI descriptions) was created now because Project Settings needs it; Phase 5 reuses it. **Provider/model overrides:** the field exists (`settings.modelOverrides`); the picker comes with the model catalog in Phase 6. Project Settings → Export is shown as Coming soon (Phase 8). Game type is fixed after creation (shown read-only). New primitives: `ChoiceCards`, `TagInput`, `Menu` icon trigger, wide `Modal`.*
- Project model: name, description, cover image, genre/tags, created/updated dates, asset counts, project settings.
- `/projects`: list/grid view showing the name and key details, plus search, sort, and Create / Duplicate / Archive / Delete actions.
- **Edit** sets the project as active and opens it in `/workspace` (`/workspace?project=<id>`). The Workspace header shows the active project and has a project switcher.
- **Project Settings** (nested in the project; reachable from the project card menu and the Workspace header): name, description, default category, default AI provider/model overrides, and custom categories.
- **Platform Focus** (item 3): the Create Project flow requires a choice between **Mobile First** and **Web First**, explained in one line each (text in config). The choice is stored on the project as `platformFocus`, shown as a badge on the project card, and can be changed in Project Settings. It sets defaults for the game: preview device order, orientation, touch vs. mouse/keyboard controls, and which export targets are enabled (Phase 8).
- **Game Type:** the Create Project flow also asks for **2D** or **3D**. 3D is shown but disabled and marked **"Coming Soon"** in V1. The choice is stored as `gameType` and decides which game template the project uses (Phase 7). Options and availability flags live in `config/game_platform_config.ts`.
- Data starts in localStorage behind a `ProjectRepository` interface, so Phase 9 can swap in the DB without changing the UI.

**Done when:** you can create a project, edit it in the Workspace, and change its project settings.

### Phase 4 — App Settings Section ✅ Done (2026-11-29; approved by the lead)
*Notes: Settings are tabs (`/settings?section=…`) and save as they change; there is no save bar. **Where things are stored:** Appearance stays in `uiStore` (the pre-paint script reads it, so there's no flash), layouts stay in `layoutStore`, and default models are in a new `appSettingsStore` (zod-validated). The settings **schema** is in `src/lib/schemas/appSettings.ts` like the project schema; the options, defaults, and text are in `config/app_settings_config.ts`. **Accent intensity** is Subtle / Standard / Vivid and changes only the violet tokens. **Density** is Comfortable / Compact and scales Tailwind's spacing unit, bar heights, and dock tabs (text size unchanged). **AI providers:** keys are never entered in the UI (they stay in `.env`, per §10); the page shows whether each key is set via `GET /api/providers/status`. Whether the key actually works is checked on the first generation (Phase 6). Anthropic is listed as Coming soon. The **model catalog** (`config/providers_config.ts`) and **output types** (`config/generation_config.ts`) were created now, ahead of Phase 6; the fal.ai endpoint ids come from fal.ai's docs and get confirmed against the live API in Phase 6. **Storage** shows browser space per area and offers "Reset workspace layouts" and "Reset app settings" (projects are deleted from Projects only). "Manage layouts…" in the Workspace Layout menu opens Settings → Workspace. New primitive: `SegmentedControl`.*
- `/settings` (app-wide, not per-project): Appearance (theme, accent intensity, UI density), Workspace (default preset, manage presets), AI Providers (enter keys and choose default models; keys are stored server-side only, see §6), Storage/usage, and About.
- Settings schema and defaults live in `config/app_settings_config.ts`.
- **AI Providers** section in V1: shows whether fal.ai is connected (via a server-side `FAL_KEY` check) and lets the user choose default models for each output type (image, video loop).

**Done when:** every setting saves, and appearance settings apply right away.

### Phase 5 — Asset Library, Categories & Reference Board ✅ Done (2026-11-29; approved by the lead)
*Notes: Asset records (zod, `src/lib/schemas/asset.ts`) are stored by `localAssetRepository` behind `AssetRepository`; files go through `POST /api/uploads` and `GET/DELETE /api/files/<key>` to a `StorageService` (disk at `.local-storage/uploads` in development, gitignored; R2 in Phase 9). Uploads: PNG/JPEG/WebP/GIF up to 20 MB, MP4/WebM up to 200 MB; SVG refused (it can carry scripts). Keys are made on the server and validated on every request; videos stream with byte ranges. Reference items **are** assets with `onReferenceBoard: true` (uploads and notes start there; the Inspector can show or hide any asset on the board). Text items are called **notes** in the UI. Ticks and the open asset live in `selectionStore` (persisted per project). Real content now in Reference Board, Asset Library, Preview, Inspector, and Category Guide; the Generation panel shows the ticked references (its prompt/model/Generate part is Phase 6). Also: project covers (Inspector → "Use as project cover"), asset counts on project cards, duplicating a project copies its assets (files shared, deleted only when no asset uses them), deleting a project deletes its assets and unused files, Settings → Storage shows uploaded file size, `?tab=` opens a Project Settings tab. The upload route reads the whole body into memory, which is fine locally; Phase 9 switches to signed direct uploads (Vercel caps bodies at ~4.5 MB). New primitives: `InlineSelect`, `Pill` (moved from Settings), `Checkbox` `hideLabel`, `SegmentedControl` `size`.*
- **Asset model:** id, projectId, name, **purpose** (`game` | `promo`), category (for game assets) or promoType (for promo assets), tags[], kind (`text` | `image` | `video` | `animation`), content/file reference, source (`uploaded` | `generated`), lineage (which inputs produced it), and timestamps.
- **Categories:** four built-in categories, each with a **description written for AI** that tells the model what the category means and how to treat it. The descriptions live in `config/asset_categories_config.ts`. Projects can add custom categories and override descriptions.
  - **Character**: the player, NPCs, and enemies.
  - **Item**: game assets that a player may collect, hold, and wear.
  - **Object**: game assets that exist in the game world.
  - **Setting**: areas within games or whole game worlds. Settings guide the creation of individual assets (e.g., a selected Setting gives context for a Character generation), and they are sometimes used as backdrops or backgrounds.
- **Reference Board panel:** add text snippets (paragraphs), upload images and videos, tag them, and tick a checkbox on any item to include it in the next generation. A selection summary shows, for example, "3 text · 3 images selected", with Clear and Select-all actions.
- **Asset Library panel:** filter by purpose (Game / Promotional), category, tag, kind, and source. Thumbnails and a detail view come from the Inspector and Preview panels.
- File uploads go through a `StorageService` interface: local filesystem in dev, S3-compatible later.

**Done when:** a project holds tagged text, image, and video items, and their selection state drives the Generation panel.

### Phase 6 — Asset Generation Pipeline ✅ Approved (2026-11-30)
*Notes: **Live fal.ai check blocked:** FAL_KEY is accepted, but fal.ai refuses every job with "User is locked. Reason: Exhausted balance." The fal account needs a top-up (fal.ai/dashboard/billing); the error now shows in the thread as fal's own message. Everything up to fal's queue was run against the live API (request checks, prompt, client, auth), and the rest is covered by unit tests with a fake provider and e2e tests with the routes mocked. **Model catalog** (`config/providers_config.ts`) was rechecked against fal's OpenAPI schemas on 2026-11-30. Each model has several **endpoints**, and the adapter picks one by how many images are ticked (text only / one / several), so one picker entry covers e.g. FLUX Kontext's three endpoints. Models: Nano Banana Pro (new image default), Nano Banana, FLUX.1 Kontext [pro], FLUX.2 [pro], Seedream 4.0; Kling 2.5 Turbo Pro and Kling 3.0 Standard for video loops (FLUX Kontext [dev] was dropped: it can't work from text alone). **Jobs are stateless on the server:** fal's request id is the job id, and the browser keeps the thread (`gcs-generations`) and polls `GET /api/generate/<id>`; the finished file is copied into our storage as `<projectId>/<jobId>.<ext>` (fal links expire), so checking twice never downloads twice. The Workspace polls, so jobs finish even with the Generation panel closed. Reference images are uploaded to fal's storage per request (fal can't reach this server). Only https files from fal's hosts are downloaded, with the same type and size limits as uploads. **Video loops** end on their first frame (Seamless loop, on by default) and start from the first ticked image; ticked videos are described in the prompt (models don't take video input yet). **Consistency aids:** assets have pinned references (Inspector → Consistency); Regenerate ticks an asset's inputs plus its pins and sets up the panel to make a new version, which keeps the original's description, tags, and pins. Saved results are named after their instructions. **Costs:** fal's queue API doesn't return a cost, so none is recorded yet. Project Settings → Generation now picks a model per output type. New dependency: `@fal-ai/client`. No new `.env` values. **Added 2026-11-30 (lead's request): Cloudflare Workers AI as a second provider** for free testing (10,000 neurons/day). Models: FLUX.2 [klein] 4B (up to 4 references, ~100 images/day free), FLUX.2 [dev] (up to 4 references, a few images/day free), FLUX.1 [schnell] (text only). Images only; video loops stay on fal. Model pickers group models by provider, and each provider's keys are checked separately. Cloudflare answers synchronously, so its image is stored during `POST /api/generate` and the first status check finds it. Reference images are shrunk to 512 px (Cloudflare's limit) with `sharp` (new direct dependency). New `.env` values: `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`. **Checked live on 2026-11-30** through the app's routes: FLUX.1 [schnell] text only (about 3 s, 1024×1024 JPEG), FLUX.2 [klein] 4B text only (about 10 s, 1:1 → 1024×1024), and FLUX.2 [klein] 4B with one reference image (about 5 s, 16:9 → 1344×768, kept the reference's design). This confirmed that [klein] uses the same `input_image_N` fields as FLUX.2 [dev]. Cloudflare returns JPEG.*
- **Prompt Builder** (server-side, pure function, unit tested): turns `{ category, categoryDescription, selectedTexts[], selectedImages[], selectedVideos[], chatMessage, projectContext }` into a provider-neutral `GenerationRequest`. Prompt templates live in `config/generation_config.ts`.
- **Provider adapters:** a `GenerationProvider` interface that handles reference images and returns job handles. The first adapter is **fal.ai** (using its queue API). Images come first. Short video loops follow once the image flow is stable. The fal.ai model catalog is kept in `config/providers_config.ts` (model ID, label, supported output types, whether it accepts reference images). `FAL_KEY` is kept in `.env`.
- **Model picker:** the Generation panel has a model dropdown, filtered by the chosen output type. Its default comes from project settings, then app settings, then config.
- **Output types:** Image and **Video loop** work in V1. **Sprite sheet**, **skeletal/rig animation**, and other animation formats appear in the output-type dropdown, disabled and marked **"Coming Soon"**. The list of output types and their availability flags lives in `config/generation_config.ts`.
- **Generation jobs:** `POST /api/generate` creates a job → the server calls the provider → status is reported by polling or SSE (queued → running → succeeded/failed) → the output is stored as a new Asset with lineage pointing to its inputs.
- **Generation panel UI:** chat-style thread (your prompt + results), category dropdown, output type (Image, Video loop, Coming Soon types), model picker, the selection summary from the Reference Board, a Generate button, a progress state, and actions on results (Save to library, Use as reference, Regenerate, Discard).
- **Consistency aids for characters:** "pin" canonical reference images for an asset so they are auto-selected whenever that asset is regenerated, and keep the category plus the asset's description in every prompt.

**Done when:** the example from the App Initial Description works end to end. With 10 paragraphs and 10 images on the board, the user ticks 3 of each, picks "Item", clicks Generate, and gets a saved Item asset whose lineage lists the 6 inputs.

### Phase 6b — Promotional Materials (item 2) ✅ Approved (2026-11-30)
*Notes: **Mode:** the Generation panel's toolbar has a **Game asset / Promotional** switch. It is stored with the panel's form per project, and the **Promote** preset opens the panel in Promotional mode once; after that, the user's choice stands. **Promo types, formats, platforms, copy kinds, composer layouts, and all promo text** live in `config/promo_config.ts`. Picking a platform also picks its usual format. The CTA follows Platform Focus ("Download on iOS and Android" or "Play now in your browser"). **New output types:** `video` ("Video clip", promo only) for commercials and `text` for ad copy. Settings → AI providers and Project Settings → Generation pick a default model for each. **Shapes:** 4:5 was added. FLUX.1 Kontext has no 4:5 and makes 3:4; Kling text-to-video makes only 16:9, 9:16, or 1:1, so other shapes use the nearest. Store sizes are generated at the nearest shape, and the panel says the Ad Composer crops them on export. **Promo images** tell the model not to draw any text, because the Composer adds it sharply. Promos can generate from the project alone, with nothing ticked. **Commercials** are single shots on Kling. With an image ticked, Kling animates the first one and the clip takes that image's shape; with none, the new Kling text-to-video endpoints make the clip from text in the chosen shape. Commercials never loop. Multi-scene trailers show as Coming soon in the Promo type list. **Ad copy** goes to `POST /api/copy`, which calls Claude through the official `@anthropic-ai/sdk` (new dependency) and answers in one request. It can send up to 4 ticked images, shrunk to 1024 px JPEG. Models: Claude Opus 5.5 (default), Sonnet 5.5, and Haiku 5.5, at low effort. Opus and Sonnet requests use Anthropic's server-side fallbacks (beta), so a declined request is retried on a suitable model. Refusals and cut-off answers show clear errors. Copy is saved as a Promotional note, and its lineage records the prompt. **Ad Composer** (Preview → "Compose ad", on any image): format, layout (bottom, top, center, or headline top with the button at the bottom), text color, headline, subline, button, and "Write with Claude", which returns JSON fields through structured output. The ad is drawn on a canvas at the format's full export size in the app's fonts, so the preview matches the export exactly. **Export PNG/JPG** downloads it; **Save to library** uploads it as a Promotional image whose lineage is the source image. The layout math (`src/features/promo/adLayout.ts`) is pure and unit-tested. The Composer's fields are saved per project in `gcs-ad-composer`, which is listed under Settings → Storage. The Inspector edits a promo asset's promo type. Regenerate on a promo asset reopens Promotional mode. New `.env` value: `ANTHROPIC_API_KEY`. The Anthropic provider is no longer "Coming soon". **Checked live on 2026-11-30** with Cloudflare (free): a 9:16 Image ad of the reference hover-bike, made in the real UI on FLUX.2 [klein] 4B in about 15 s, then composed and exported at 1080×1920. **Claude checked live the same day** through `POST /api/copy`. Opus 5.5 wrote headlines and taglines from the project alone in about 10 s. Haiku 5.5 returned the Ad Composer's JSON fields from one reference image in about 3 s. Opus used Markdown bold, so the system prompt now asks for plain text. Video commercials weren't run live: the lead is holding off on a fal top-up until the plan is finished.*

Promo materials use the same pipeline (selection checkboxes, chat, model picker, jobs, lineage), with a different set of types and descriptions.
- **Purpose toggle** in the Generation panel: **Game Asset** | **Promotional**. Game Asset shows the category dropdown (Character/Item/Object/Setting). Promotional replaces it with a **Promo Type** dropdown, plus **format/aspect-ratio** and **platform** pickers.
- **Promo types**, each with a description written for AI (in `config/promo_config.ts`, same pattern as categories):
  - **Image Ad**: a static ad (social feed, banner, display).
  - **Commercial / Trailer**: a short video ad.
  - **Social Post**: an image or short video plus caption for social channels.
  - **Store Listing Art**: App Store / Google Play screenshots, feature graphic, promo banner.
  - **Key Art / Poster**: the game's hero image.
  - **Ad Copy**: text only (headlines, taglines, captions, store description, commercial script).
- **Format presets** (in config): 1:1, 4:5, 9:16 (stories/reels/shorts), 16:9 (YouTube/web), and the required store sizes. Each preset sets the generation aspect ratio and the output size.
- **Consistency with the game:** the user ticks the game's own Characters, Settings, Items, and Objects on the Reference Board, so promos show what the game actually looks like. Prompts also include the project's name, description, and Platform Focus (e.g., a Mobile First game defaults to vertical formats and "download on iOS/Android" calls to action).
- **Text in promos:**
  - **Ad Copy** generates text with the Claude API through a text provider adapter. `ANTHROPIC_API_KEY` is added to `.env.example` in this phase.
  - **Ad Composer** (simple, in the Preview panel): put generated or typed headline, tagline, and call-to-action text over a generated image using layout templates (config), then export as PNG/JPG. This keeps text sharp, because AI image models often render text poorly.
- **Commercials in V1:** single-shot video ads generated from references, in vertical or horizontal formats. **Multi-scene trailers** (stitching several clips with text cards and music) appear as **"Coming Soon"**.
- **Store Listing Art** feeds the Phase 8 store-readiness checklist (screenshots and feature graphics).
- New built-in layout preset **"Promote"**: Reference Board, Generation (Promotional mode), Preview with the Ad Composer.

**Done when:** a user ticks a Character and a Setting, chooses Promotional → Image Ad → 9:16, generates an image, adds a generated headline and call to action in the Ad Composer, and exports it. A single-shot video commercial can also be generated from the same references, and both are saved as Promotional assets with lineage.

### Phase 7 — Game Build & Device Preview (item 3) ✅ Approved (2026-11-30)
*Notes: **Manifest:** asset records live in the browser until Phase 9, so the Workspace builds the manifest (`buildManifest`) and writes it with `PUT /api/play/<id>/manifest` whenever its content revision changes. The server checks it (only this project's image files, only from `/api/files`) and serves it at `/play/<id>/manifest.json`; manifests are files in `.local-storage/manifests` until Phase 9. The game uses **game-purpose images that have a category**, generated before uploaded, then newest. Uploads start with no category, so a user gives them one (Inspector) to put them in the game. **Starter 2D game** (Phaser 4.2, new dependency `phaser`): Character → player, Items → collectibles (score, respawn), Objects → obstacles, Setting → background, and simple shapes for anything missing. It is deliberately simple: real gameplay is written by AI after V1. **UI profiles** (`config/game_platform_config.ts`): mobile (orientation lock, joystick or tap to move, size, safe areas) and desktop (orientation, keyboard or click to move, HUD size). Defaults follow Platform Focus; each value can be changed in Project Settings → Platforms → Game UI profiles (`settings.gameProfiles`, which defaults to empty for existing projects). **/play/<id>** has no nav rail. It takes `?profile=` and `&safe=` from the preview, otherwise detects the device. It shows a "rotate your device" screen when a phone is held the wrong way, and hot-reloads over a `BroadcastChannel` without reloading the page. **Device Preview:** Both / Phone / Desktop. Phones are generic iPhone-size and Android-size presets (393×852, 440×956, 412×915, 360×800) with safe areas and a drawn notch, plus rotate. Windows are 1280×720, 1366×768, 1440×900, and 1920×1080. Frames always zoom to fit; a draggable window resize was left out, because the presets cover it and the frame is scaled anyway. Reload, open in a new tab. The order follows Platform Focus. The preview iframe can't change the computer's pixel ratio, so the preset's ratio is listed for reference only. **Screenshot capture** for the store checklist moves to Phase 8 with the checklist itself. **Tests:** e2e workers are capped at 4 (`E2E_WORKERS`), because two Phaser games per test slowed the shared dev server enough to time out other tests at 6 workers. Checked in a real browser: three real images (bike, parcel, flooded street) appear in both views; keyboard play collects items; rotate shows the prompt; changing a category hot-reloads the running game. Note for later: generated sprites keep their background (no background removal yet), which shows around the player and items in the game.*

- **Game template:** each project gets a starter HTML5 game build from the template for its `gameType`. V1 includes only the **2D Phaser template**. A template-registry interface lets a 3D template be added later without touching the preview or export code. The build is a static web bundle served at `/play/<projectId>`. It loads the project's assets from a generated **asset manifest** (`/play/<projectId>/manifest.json`), so generated Characters, Items, Objects, and Settings appear in the running game.
- **Responsive game shell:** the template detects form factor and orientation. It applies a **mobile UI profile** (touch controls, larger hit targets, safe-area insets, portrait or landscape lock) or a **desktop UI profile** (mouse/keyboard, a denser HUD). Each profile is customizable per project. The defaults follow `platformFocus`, and all profile values live in `config/game_platform_config.ts`.
- **Device Preview panel** (new Workspace panel), with two views that can be shown side by side or as tabs:
  - **Smartphone view:** the game in an on-screen phone frame. A device picker offers generic iPhone-size and Android-size presets with viewport, pixel ratio, and safe areas. It also has rotate, zoom-to-fit, and reload controls.
  - **Desktop view:** the game in an on-screen desktop window with browser-style chrome, a resizable frame, and resolution presets (e.g., 1280×720, 1920×1080).
  - Both views are sandboxed iframes of `/play/<projectId>` with a query flag that forces the matching UI profile. They hot-reload when assets change.
- New built-in layout preset **"Playtest"**: Device Preview (phone + desktop side by side), Asset Library, Inspector.

**Done when:** a project's generated assets show up in the running game, and the same game renders correctly in both the smartphone and the desktop views, each with its own UI profile.

### Phase 8 — Native Mobile Packaging & Store Readiness (item 3) ✅ Approved (2026-11-30)
*Notes: **Where:** Project Settings → Export (the tab is no longer Coming soon). It works on the page's unsaved values, so the checklist follows every edit and downloads use what's on screen. **Settings** (`settings.export`, partial; `resolveExportSettings` fills defaults): targets (default from Platform Focus), app name, iOS bundle ID, Android application ID (both default to `com.example.<name>`, which the checklist asks to replace), version, build number, app icon, splash screen, background color, and privacy policy URL. Orientation comes from the mobile UI profile (Platforms tab). **Icons and splash can be generated:** new promo types **App icon** and **Splash screen** (square). **Exports are built in the browser**, because asset records live there until Phase 9, so this also works once deployed: the browser fetches the game runtime and asset files, draws every icon size on a canvas, zips with `fflate` (new dependency), and downloads. **Game runtime:** each template has a standalone entry (`src/game/runtime/phaser2d.ts` + `boot.ts`) that `scripts/build-game-runtime.mjs` bundles with `esbuild` (new dev dependency) into `public/game-runtime/` (gitignored) before `npm run dev` and `npm run build`. **Web build:** index.html, game.js, game-manifest.json (relative asset paths), assets, manifest.webmanifest (fullscreen, locked orientation, 192/512/maskable icons), apple-touch icon, and a cache-first service worker. **Checked by Chrome's own installability check with zero errors, and it runs offline after the first visit** (automated e2e test). **Native project (Capacitor 9):** `www/` (the same game, without the service worker), `assets/` icon and splash sources, `capacitor.config.json`, `app-settings.json`, `apply-app-settings.mjs` (sets the iOS bundle ID, version and build on both platforms, and the locked orientation in Info.plist and AndroidManifest; on iPad also full screen), `package.json` with `setup:android` / `setup:ios` / `open:*` scripts, and a README. **Checked on this machine (Windows):** the exported project installed, `cap add android` and `cap add ios` (Swift Package Manager) succeeded, `@capacitor/assets` generated 38 Android and 7 iOS images, and the settings script patched all four native files correctly. **Not yet checked: running on an iOS simulator or Android emulator.** This machine has no Android SDK, and iOS needs a Mac. Capacitor 9 needs **Node.js 24**; this machine has Node 22, so the check used Node 24 through `npx` (the README and `engines` say so). **Store-readiness checklist** per target (pass / check / missing, each with how to fix it): name, IDs (format plus "use your own domain"), version and build, icon (square, at least 1024 px), splash (at least 2732 px), privacy URL (https), permissions (none needed by the starter game), iPhone 6.9-inch screenshots (at least 1), Google Play phone screenshots (at least 2, 320–3840 px, at most 2:1), and the feature graphic (1024 × 500). Web: name, install icons, offline, and HTTPS (a "check" until hosted). **Screenshot capture:** Device Preview → "Capture store screenshots" snapshots the phone game and saves it at the App Store (1320 × 2868) and Google Play (1080 × 1920) sizes, turned when the phone is sideways, as Promotional "Store listing art". The feature graphic comes from the Ad Composer's "Google Play feature graphic" format. No new `.env` values.*

- **Export panel / Project Settings → Platforms:** set the app name, bundle ID (iOS) / application ID (Android), version, app icon, and splash screen (both can be generated with the asset pipeline), orientation, and target platforms. Mobile First projects enable iOS and Android by default. Web First projects enable Web/PWA by default and can still turn on iOS and Android.
- **Web export:** a static bundle plus PWA manifest and service worker, downloadable as a .zip and deployable.
- **Native export:** generate a **Capacitor** project (iOS + Android) around the game bundle, downloadable as a .zip that opens in Xcode and Android Studio.
- **Store-readiness checklist:** icon sizes, splash screens, privacy policy URL, required permission descriptions, version/build numbers, and screenshots and feature graphics (captured from the Device Preview or generated as Store Listing Art in Phase 6b). Shown per platform with pass/fail status.
- **Not in V1:** fully automated cloud builds and store submission (signing, uploading to App Store Connect / Google Play Console). These are noted as a follow-up step, because iOS builds need macOS and Apple developer credentials.

**Done when:** a Mobile First project exports a Capacitor project that builds and runs on an iOS simulator and an Android emulator, and a Web First project exports an installable PWA.

### Phase 9 — Persistence, Backend Hardening & Deployment ✅ Approved (2026-12-01)
*Notes: **Database:** Postgres through **Prisma 7** (Prisma 8 is a release candidate and needs a newer Node 22) with the `pg` driver adapter, the same code for Neon and local. Tables: Project, Asset, GameManifest, UserDocument, UsageEvent, each with `ownerId`. The server implements the existing `ProjectRepository` / `AssetRepository` interfaces, and the browser's stores now use API-backed versions of them. **Layout presets, app settings, generation threads, ticks, Device Preview and Ad Composer choices** are saved as one database document per store (`UserDocument`, `/api/state/<name>`) through a zustand storage adapter, rather than their own tables: they're whole-state documents only this UI edits, so tables would add code but no queries. A store never writes until its saved state has been read, so defaults can't overwrite the database. Appearance and the last-open project stay per browser. **Moving old data:** the first time a browser with Phase 3–8 data opens the app on an empty database, its projects, assets, and UI state move in (ids and dates kept) and its disk files are copied to R2; the browser copy is kept. **Files:** Cloudflare R2 when its four values are set, else the local disk. Uploads go from the browser straight to storage with a signed link that fixes the type and exact size (no Vercel body limit); downloads redirect to signed R2 links; images drawn on canvases load with CORS (the bucket needs the CORS policy in `R2_CORS_RULES`); asset creation checks the file in storage; files in use can't be deleted. Manifests moved to the database. **Hardening:** per-minute and daily limits on generations, Claude requests, and uploads, counted in the database so they hold across serverless instances (`USAGE_LIMITS`; a refused request never reaches a provider); Settings → Storage shows them. **Access password:** with no accounts, a deployed site is protected by `APP_PASSWORD` (`src/proxy.ts`, `/unlock`, httpOnly HMAC cookie). **Local DB:** `npm run db:local` (`prisma dev`, no Docker). **Tests:** e2e runs on its own `prisma dev` database (started, migrated, and stopped by `scripts/e2e-server.mjs`; never wiped) with a random owner per test. **Checked live on 2026-12-01 against the lead's Neon database and R2 bucket** (as a throwaway test owner, cleaned up afterwards): browser data moved in and its disk file was copied to R2; the file loaded from R2 through a signed redirect and was exported from a canvas; a new upload went straight to R2 and became an asset with the size read from R2; a wrong-size signed upload was refused; a second browser saw the same project, assets, and a synced setting; usage was counted. **Deploying to Vercel** is ready (`npm run vercel-build` runs migrations) but not done: it needs the lead's Vercel project and env values. New `.env` values: `APP_PASSWORD`, `FILE_STORAGE` (optional); `DATABASE_URL` is now required. New dependencies: `prisma`, `@prisma/client`, `@prisma/adapter-pg`, `pg`, `aws4fetch`.*

- Move the repositories from localStorage to Neon Postgres via Prisma (Projects, Assets, Categories, LayoutPresets, GenerationJobs, AppSettings).
- Use Cloudflare R2 for files, with signed upload and download URLs.
- Deploy to Vercel (preview and production environments).
- Stay single-user (no login). Multi-user accounts are out of scope for V1. The schema keeps an `ownerId`-ready shape so they can be added later.
- Add rate limiting and cost guards on generation endpoints. Never send provider keys to the client.

**Done when:** data survives a server restart and stays the same across browsers for the same user.

### Phase 10 — Polish & QA ✅ Built (2026-12-05). Awaiting the lead's review
*Notes: **Small screens:** below 1024px the Workspace shows one panel at a time with a tab strip (the dock layout is kept for wider windows; the Layout and Window menus are hidden). Below 640px the nav is a bottom tab bar. **Keyboard:** a "Skip to content" link, plus F6 / Shift+F6 to move between the nav, header, and each panel group (dockview's tabs already handle arrow keys). Text fields and menu items now show the full focus ring. **Contrast:** a unit test checks every listed color pair for WCAG AA in both themes and all accent strengths. Four light-theme colors were darkened slightly to pass: faint text, signal green (the Generate button), danger red, and warning amber. **States:** loading placeholders on Workspace, Projects, and Project Settings. "Couldn't load your projects" with Try again when the server or database can't be reached. Toasts when saved layouts or settings can't be read or saved (saves retry automatically). **Undo** (8-second toast): deleting assets, projects, and layout presets, and discarding generation results. Deletes become final when the toast closes or the page closes, and the server now cleans up unused files in the same request, so a delete that starts as the page closes still finishes. The confirm dialogs for assets and projects stay. **Tests:** new e2e `core-flows.spec.ts` (Mobile First and Web First: references → generate → save → the asset runs on the phone and in the desktop window) and `polish.spec.ts`. The other listed flows were already covered: image ad and commercial (`promo.spec.ts`), layout presets (`workspace.spec.ts`, `settings.spec.ts`), and web and native export (`export.spec.ts`). New unit tests are in `polish.test.ts` and `contrast.test.ts`. All 36 e2e and 178 unit tests pass. **Bug fixed along the way:** opening `/workspace` without a link forgot the last project. No new `.env` values or dependencies.*

- Responsive behavior. Desktop-first, because a docking UI isn't practical on phones. Small screens fall back to a single-panel tabbed view.
- Accessibility: keyboard navigation of panels and nav, focus states, contrast checks in both themes.
- Empty states, loading skeletons, error toasts, and undo for destructive actions.
- Playwright e2e for the core flows: create project (Mobile First and Web First) → add references → generate → save → see it in the Device Preview (phone + desktop); generate an image ad with the Ad Composer and a video commercial; save/load layout presets; web and native export.

## 5. Config Files to Be Added

| File | Contents |
|---|---|
| `config/site_metadata.ts` | App name, title, description, metadata |
| `config/ui_config.ts` | Shell sizes, nav items, spacing, animation durations, all UI strings |
| `config/theme_config.ts` | Light/dark color tokens (green/purple accents), radii, shadows, glows, fonts |
| `config/panel_config.ts` | Panel type metadata and built-in layout presets |
| `config/routes_config.ts` | Route paths and nav ordering |
| `config/asset_categories_config.ts` | Built-in categories + AI-facing descriptions |
| `config/generation_config.ts` | Prompt templates, output types, purposes (Game / Promotional), limits, polling intervals |
| `config/promo_config.ts` | Promo types + AI-facing descriptions, format/aspect-ratio presets, store asset sizes, Ad Composer layout templates, call-to-action strings |
| `config/providers_config.ts` | Provider IDs, model IDs, endpoint base URLs |
| `config/app_settings_config.ts` | App settings schema defaults |
| `config/game_platform_config.ts` | Game Type options (2D / 3D Coming Soon) + template mapping, Platform Focus options + labels, mobile/desktop UI profile defaults, device preview presets (phone sizes, desktop resolutions), export targets, store-readiness checklist items |
| `config/external_links.ts` | External URLs (docs, support) when needed |
| `config/dev_config.ts` | Dev server port, e2e base URL/timeouts, test file locations *(added in Phase 0)* |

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

7. **Multi-platform games (item 3):** included in V1 as Phases 7–8. Fully automated store submission is a follow-up step after V1.

8. **Game type / engine:** the user picks **2D or 3D per project**. V1 ships 2D (Phaser). 3D (Three.js/Babylon.js) is marked "Coming Soon".
9. **Gameplay authoring:** **AI-generated code + chat**, using the **Claude API**. Scheduled **right after V1** (see §9). V1 ends with the starter template showing the project's assets.
10. **Promotional materials** (App Initial Description item 2, added 2026-11-28): a core part of the pipeline, so it is in V1 as Phase 6b.
11. **Text provider for promo copy:** **Claude API in V1**. `ANTHROPIC_API_KEY` is added to `.env.example` in Phase 6b, and the same setup is reused for AI gameplay coding after V1.

## 8. Immediate Next Step

Start **Phase 0 — Project Scaffold** once the lead approves this plan.

## 9. After V1 (Deferred)

- **AI Gameplay Coding** (lead decision 2026-11-28): users describe mechanics, rules, levels, and controls in a chat, and **Claude** (Anthropic API) writes and edits the game's code. The code is shown in a new **Code** panel and runs live in the Device Preview. This gets its own numbered plan. It will need an `ANTHROPIC_API_KEY` in `.env`. That key is already added in Phase 6b for promo copy. Groundwork in V1: the game template keeps gameplay code in a clearly separated module that the template registry can rebuild, so AI-written code can be dropped in later.
- **3D game template** (Three.js or Babylon.js), shown as "Coming Soon" in V1.
- **Multi-scene trailers / commercial editor:** stitch several generated clips with text cards, transitions, voiceover, and music. Shown as "Coming Soon" in V1.
- **Ad campaign links** to Costs & Revenue: ad spend and the user acquisition each promo brings in.
- **Costs & Revenue section** (App Initial Description item 4): a new left-nav section with tables and graphs of what we spend making each game (e.g., AI generation costs from fal.ai jobs, hosting, store fees) and what we earn. It also includes projection tools for user acquisition, activity, in-app purchases, and similar rates. **This waits until V1 is complete** and gets its own numbered plan. Groundwork in V1: generation jobs already record provider, model, and timestamps. We will also save each job's **cost** when fal.ai returns it, so spending history is ready when this section is built.
- Automated cloud builds and store submission for iOS and Android.
- Additional animation output types (sprite sheets, rig animation) that are marked "Coming Soon" in V1.
- Additional AI providers beyond fal.ai.
- Multi-user accounts.

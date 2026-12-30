# App Software Architecture

**Last updated:** 2026-12-05
**Status:** **Phases 0–10 implemented**, which is all of V1 in `Plans/1 - Initial Development Plan.md`: the scaffold; shell, theming, and navigation; Workspace panels and layout presets; Projects and Project Settings; App Settings; assets and the Reference Board; the generation pipeline; promotional materials; game build and Device Preview; export; database persistence; and polish and QA. §0 describes what each phase built. The numbered sections after it are the original target architecture. Deploying to Vercel and the post-V1 work in the plan's §9 are still to do.

## 0. Current Implementation (Phases 0–10)

| Item | Detail |
|---|---|
| Runtime | Node ≥ 20.9 (developed on Node 22) |
| Framework | Next.js 16 (App Router, Turbopack dev), React 19 |
| Language | TypeScript `~6.0.3`, `strict`. Pinned below 6.1 because typescript-eslint doesn't support TS 7 yet |
| Styling | Tailwind CSS 4 via `@tailwindcss/postcss` (`src/app/globals.css`) |
| Lint / format | ESLint 10 flat config (`eslint.config.mjs`: next core-web-vitals + next typescript + prettier), Prettier (`.prettierrc.json`) |
| Tests | Vitest 5 (`vitest.config.ts`, `tests/unit/`), Playwright (`playwright.config.ts`, `tests/e2e/`, Chromium; starts and stops the dev server itself) |
| Path aliases | `@/*` → `src/*`, `@config/*` → `config/*` (in `tsconfig.json` and `vitest.config.ts`) |
| Config files in use | `config/site_metadata.ts` (layout metadata), `config/theme_config.ts` (color tokens per mode, radii, motion, storage key, `data-theme`/`data-nav` attributes), `config/routes_config.ts` (routes, nav items), `config/ui_config.ts` (shell sizes, all UI strings), `config/panel_config.ts` (panel types, built-in presets, dock sizes/theme, Workspace text, layout storage key), `config/projects_config.ts` (project storage keys, limits, sorts, all Projects / Create Project / Project Settings / Workspace-project text), `config/game_platform_config.ts` (game types with availability, Platform Focus options and their defaults), `config/asset_categories_config.ts` (built-in categories with AI descriptions, limits), `config/app_settings_config.ts` (Settings sections, storage areas and budget, app version, all Settings text), `config/providers_config.ts` (providers with their env key names, the fal.ai model catalog with each model's endpoints, input fields, aspect mapping, and video options; default models; allowed output hosts; status route), `config/generation_config.ts` (output types with availability, aspect ratios, video defaults, routes, limits, polling intervals, prompt templates, all Generation panel text and errors), `config/assets_config.ts` (asset storage keys, kinds/purposes/sources, limits, upload rules, file routes and headers, file storage folder, all panel text), `config/dev_config.ts` (dev port, e2e settings, Next dev indicator position) |
| State | Zustand: `src/stores/uiStore.ts` (Appearance: theme preference, accent intensity, density; plus nav collapsed; persisted to localStorage key `gcs-ui`, `skipHydration` + rehydrate in `UiSync`; unknown stored values fall back to defaults), `src/stores/appSettingsStore.ts` (default model per output type; key `gcs-app-settings`, validated with zod on load), `src/stores/toastStore.ts`, `src/features/workspace/layoutStore.ts` (current layout, active/default preset, user presets; localStorage key `gcs-workspace`, versioned) |
| Docking | `dockview-react` 8.x (Workspace panels) |
| Validation | `zod` 4.x (`src/lib/schemas/`; shared with the server API in Phase 9) |
| Projects data | `src/lib/repositories/ProjectRepository.ts` (async interface) + `localProjectRepository.ts` (localStorage key `gcs-projects`, versioned document) ; `src/features/projects/projectStore.ts` (Zustand cache + `activeProjectId`, persisted to `gcs-active-project`) |
| Icons | `lucide-react` |
| Fonts | `next/font/google`: Sora (display) and Instrument Sans (body) in `src/app/fonts.ts`. **Config-paradigm exception:** next/font requires literal options at the call site |
| Excluded | `config/EXAMPLE - *.ts` is excluded from tsc, ESLint, and Prettier (reference files from another project) |
| Env | `.env.example` lists `DATABASE_URL`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `FAL_KEY` |

**Scripts:** `dev`, `build`, `start`, `lint`, `typecheck`, `format`, `format:check`, `test` (Vitest), `test:watch`, `test:e2e` (Playwright).

**Routes today:** `/` → redirects to `/workspace`. `/workspace[?project=<id>]` shows the open project's docking panels (placeholder panel content). `/projects` lists projects. `/projects/<id>/settings` is Project Settings (dynamic route, client-rendered from the repository). `/settings[?section=appearance|workspace|providers|storage|about]` is App Settings. `GET /api/providers/status` reports which provider keys are set (dynamic, `no-store`, never returns a key). `/ui-kit` is an internal gallery of every primitive for design review and isn't in the nav.

### Theming pipeline (Phase 1)
1. `config/theme_config.ts` defines color tokens per mode (`light`, `dark`), radii, and motion. `config/ui_config.ts` `SHELL` defines shell sizes.
2. `src/lib/theme/buildThemeCss.ts` turns them into `--gcs-*` CSS variables: `:root` (shared tokens + fallback mode) and `:root[data-theme="<mode>"]`. `src/app/layout.tsx` injects them as a `<style>` tag in `<head>`.
3. `src/app/globals.css` maps the variables to Tailwind utilities with `@theme inline` (`bg-surface`, `text-fg-muted`, `rounded-tile`, `w-rail`, `h-topbar`, …). Tailwind's default palette is removed (`--color-*: initial`), so **only config colors can be used**.
4. **No flash on load:** `src/lib/theme/themeInitScript.ts` runs inline before paint. It reads `localStorage['gcs-ui']` (a saved theme that's no longer offered, such as the removed "system", becomes the default, Dark) and sets `data-theme` (and `data-nav` if the rail is collapsed) on `<html>`.
5. `src/components/shell/UiSync.tsx` rehydrates the store after mount and keeps the attributes in sync from then on. Themes are Light and Dark only ("Match system" was removed on 2026-12-07).
6. Custom Tailwind variants: `dark:` (from `data-theme`) and `rail-compact:` (active when `data-nav="collapsed"` **or** the screen is narrower than the `md` breakpoint).

### Logo and app icons
- `config/brand_config.ts` holds the logo: a game controller (light body, dark D-pad and start/select, one green button) on a violet gradient tile. Its colors come from the theme tokens. `src/lib/brand/logoSvg.ts` `buildLogoSvg()` draws it as SVG.
- `src/app/icon.tsx` serves it as the browser tab icon (SVG, `/icon`). `src/app/apple-icon.tsx` serves the iPhone/iPad home-screen icon (180px PNG via `ImageResponse`, square, because iOS rounds the corners itself). Next.js adds both `<link>` tags. Both paths are in `ACCESS_OPEN_PREFIXES`, so they load before the access password is entered.

### Components (Phase 1)
- **Shell** (`src/components/shell/`): `NavRail` (sections from `NAV_ITEMS`, active signal bar, collapse toggle, compact theme switcher), `ThemeSwitcher` (radio group; `compact`/`full`), `UiSync`, `SectionHeader`, `EmptyState`, `navIcons` (config icon key → lucide icon).
- **Primitives** (`src/components/ui/`): `Button` (`primary` violet, `secondary`, `ghost`, `signal` green for the single "go" action on a screen, `danger`; `sm`/`md`), `IconButton` (label required; tooltip), `Tooltip` (hover + focus, delayed), `Field.tsx` (`TextField`, `TextAreaField`, `SelectField` with label/help/error wiring), `Checkbox` (native input, violet when checked), `Tabs` (WAI-ARIA, arrow keys skip disabled tabs, optional note like "Coming soon"), `Modal` (native `<dialog>`), `Toast` (`ToastViewport` + `toast()` helper).
- `src/lib/cn.ts`: class-name joiner.
- `Menu` (`src/components/ui/Menu.tsx`, Phase 2): data-driven dropdown (WAI-ARIA menu button: arrow keys, Home/End, Escape, click-away) with headings, separators, plain/checkbox/radio items, descriptions, and badges.

### Workspace (Phase 2) — `src/features/workspace/`
- `Workspace.tsx`: section header with the toolbar, the `DockviewReact` dock (theme `DOCK_THEME`, tab right-click menu `TAB_CONTEXT_MENU`), the empty-dock watermark, and the preset dialogs. Rehydrates `layoutStore` on mount and builds the dock only after hydration.
- `useDockController.ts`: owns the `DockviewApi`. On ready it restores `currentLayout` (or applies the default preset; falls back to the factory preset with a toast if stored JSON is unusable). Layout changes are auto-saved after `LAYOUT_AUTOSAVE_DELAY_MS` and flushed on `pagehide`/unmount. Changes made while a preset loads are ignored (an "applying" guard released two animation frames later). Also handles opening and closing panels for the Window menu (new panels dock on the right edge).
- `presets.ts`: built-in presets are **declarative steps** in config (panel, reference panel, direction, width/height ratio, inactive, params), applied with `addPanel`; sizes are set after all panels exist. `validatePresetSteps` is unit-tested against every built-in. User presets are stored as dockview `toJSON()` snapshots.
- `layoutSignature.ts`: size-independent fingerprint (panel grouping, split structure, proportions rounded to `LAYOUT_SIGNATURE_RATIO_STEP`, floating groups). The store compares it with the active preset's signature to set `modified`, so window resizes and group-id changes don't count.
- `layoutStore.ts`: actions `saveCurrentLayout`, `markPresetApplied`, `addUserPreset`, `updateUserPreset`, `renameUserPreset`, `deleteUserPreset`, `setDefaultPreset`; `presetNameError` (required, unique ignoring case across built-in and user presets). On rehydrate it repairs ids that point at deleted presets.
- `panelRegistry.tsx` (panel id → component; placeholders for now), `panels/PanelPlaceholder.tsx`, `panelIcons.ts` (config icon key → lucide icon), `WorkspaceToolbar.tsx` (Layout + Window menus), `PresetDialogs.tsx` (save as / rename / delete).
- **Dock theme:** `.gcs-dock` in `globals.css` maps dockview's `--dv-*` variables to `--gcs-*` tokens, so it follows light/dark automatically. Dock sizes come from `DOCK`/`DOCK_UNITLESS` in `config/panel_config.ts` as `--gcs-dock-*` variables (built by `buildThemeCss`).
- Panel ids equal panel type ids: each panel type appears at most once per layout in V1.
- Layouts are app-wide, not per project: switching projects keeps the current arrangement.
- `Workspace.tsx` picks the project from `?project=` or `activeProjectId` (and writes the id into the URL). With no project it shows `WorkspaceEmpty` ("No project open" / "Project not found") instead of the dock. `ProjectSwitcher.tsx` sits next to the title in the header (`SectionHeader` `leading` slot). The page wraps the Workspace in `<Suspense>` because it reads search params.

### Projects (Phase 3) — `src/features/projects/`
- **Model** (`src/lib/schemas/project.ts`, zod): `id, name, description, tags[], coverAssetId (an image asset, set from the Inspector; null = monogram), gameType ('2d'|'3d'), platformFocus ('mobile_first'|'web_first'), settings { defaultCategoryId, categoryOverrides {builtInId → text}, customCategories [{id,label,summary,aiDescription}], modelOverrides {} }, archived, createdAt, updatedAt`. `normalizeTags` lowercases, trims, de-duplicates, and caps tags.
- **Repository**: `create / update / duplicate / remove / list / get`, all async. Writes validate with zod. On read, invalid entries are skipped and counted, but written back untouched so nothing is lost. `createLocalProjectRepository(storage, now, newId)` takes injectable storage/clock/id for tests.
- **Store** (`projectStore.ts`): repository first, then cache, so the UI never shows unsaved data. `load()` is idempotent and also rehydrates `activeProjectId`. `setProjectRepository()` swaps the backend (Phase 9).
- **UI**: `ProjectsView` (toolbar + grid/list), `ProjectCard` (card/row, ⋯ menu), `CreateProjectDialog`, `DeleteProjectDialog`, `settings/ProjectSettingsView` (tabbed draft form with a save bar), `settings/CategoriesSection`. Helpers: `projectQuery.ts` (`queryProjects`, `relativeTime`, `monogram`), `categories.ts` (`resolveCategories` applies overrides and appends custom categories; `categoryLabelTaken`; `removeCustomCategory` resets the default if needed).
- **Primitives added**: `ChoiceCards` (radio cards with descriptions/badges), `TagInput` (chips; Enter/comma/paste), `Menu` `iconTrigger`, `Modal` `wide` + scrollable body, `SectionHeader` `leading`.

### App Settings (Phase 4) — `src/features/settings/`
- **Where settings live:** Appearance in `uiStore` (the pre-paint script must read it synchronously); default/saved layouts in `layoutStore` (new `resetAll()`); default models in `appSettingsStore` (`src/lib/schemas/appSettings.ts`, `parseAppSettings` falls back to defaults). All localStorage until Phase 9 (`/api/settings`, `/api/presets`).
- **Accent intensity:** `ACCENT_COLOR_OVERRIDES` in `theme_config.ts` override only `accent`, `accent-strong`, `accent-soft`, and `focus`. `buildThemeCss` emits `:root[data-theme=<mode>][data-accent=<intensity>]` blocks; "standard" uses the base colors.
- **Density:** `DENSITY_TOKENS` set `--gcs-spacing`, which `globals.css` maps to Tailwind's `--spacing` (so every `p-*`, `gap-*`, `h-*`, `size-*` scales), plus overrides for shell and dock px sizes, emitted as `:root[data-density=compact]`. `DOCK.gap` can't change (dockview reads it from JS).
- `themeInitScript` sets `data-accent` and `data-density` before paint; `UiSync` keeps them in sync.
- **Models:** `src/lib/models.ts` `modelsFor(outputType)` and `resolveModel(outputType, ...choices)` (project override → app setting → `DEFAULT_MODELS` → first catalog model; skips unknown models and wrong output types). Phase 6's model picker uses it.
- **Provider status:** `src/lib/server/providerStatus.ts` `providerKeyStatus(env)` (pure, unit-tested) behind `src/app/api/providers/status/route.ts`. Only presence is checked; validating the key with fal.ai happens with the first generation.
- **Storage:** `storageUsage.ts` `measureStorage` (UTF-16, 2 bytes per character, grouped by `STORAGE_AREAS`) and `formatBytes`. The meter compares against `LOCAL_STORAGE_BUDGET_BYTES` (~5 MB).
- **UI:** `SettingsView` (tabs synced to `?section=`, written only when the user switches tabs), `AppearanceSection`, `WorkspaceSection` (reuses `PresetDialogs`, whose `dock` prop is now optional), `ProvidersSection`, `StorageSection`, `AboutSection`, `SettingRow` (`SettingRow`, `SettingGroup`, `Pill`).
- **Primitives added/changed:** `SegmentedControl` (radio group with arrow keys; `ThemeSwitcher` now uses it). `Tabs` scroll sideways when they don't fit and keep the selected tab in view.
- `APP_VERSION` is read from `package.json` with an import attribute (`with { type: 'json' }`) because Playwright loads config files in plain Node.

### Assets (Phase 5) — `src/features/assets/`, `src/lib/files/`, `src/lib/server/`
- **Model** (`src/lib/schemas/asset.ts`, zod): `id, projectId, name, description (added to prompts), purpose ('game'|'promo'), categoryId|null, promoType|null (Phase 6b), tags[], kind ('text'|'image'|'video'|'animation'), text (notes), file {key, mimeType, size, width?, height?, durationMs?} (media), source ('uploaded'|'generated'), lineage {inputAssetIds[], model?, endpoint?, prompt?, jobId?}|null, onReferenceBoard, pinnedReferenceIds[] (Phase 6, defaults to []), createdAt, updatedAt`. A refine requires text for notes and a file for everything else.
- **Records:** `AssetRepository` (`list / create / createMany / update / remove(ids)`, async) + `localAssetRepository` (localStorage key `gcs-assets`, versioned; unreadable entries kept, like projects). `assetStore.ts` caches **all** assets (single user) and does `addNote`, `uploadFiles`, `update`, `remove` (also clears ticks, a cover pointing at it, and files no remaining asset uses), `removeProjectAssets`, `copyProjectAssets` (lineage remapped). `projectAssets.ts` wraps project duplicate/delete so assets follow; the Projects UI calls these.
- **Selection:** `selectionStore.ts` (localStorage `gcs-selection`): per project, the ticked asset ids (`selected`) and the asset open in Preview/Inspector (`focused`). Panels share it and never talk to each other.
- **Files:** `StorageService` interface (`put / get(range) / size / remove`), `diskStorageService` (writes `<root>/<key>` with `wx` so keys are never overwritten; refuses paths outside the root), `getStorageService()` (root `FILE_STORAGE_DIR`; `turbopackIgnore` keeps Turbopack from tracing the whole project). Keys are `<projectId>/<uuid>.<ext>`, made only on the server (`fileKeys.ts`) and checked with `isValidFileKey` on every request. `uploads.ts` `handleUpload(form, storage)` checks the field, project id, MIME type (`UPLOAD_RULES`), and size; it's pure apart from storage and unit-tested. `range.ts` parses single `Range` headers. Client side: `fileClient.ts` (`uploadFile`, `deleteFile`, `fileUrl`, `probeMedia` reads size/length in the browser with a timeout).
- **Panels** (read the open project from `WorkspaceProjectContext`, provided around the dock): `ReferenceBoardPanel` (add note, upload/drag-drop, kind filter, checkbox cards, selection summary, Select all/Clear), `AssetLibraryPanel` (search + type/category/purpose/source/tag filters), `PreviewPanel`, `InspectorPanel` (text fields save on blur; selects, tags, and checkboxes save at once; cover; delete; details; Consistency (pins, Regenerate); lineage with model and prompt), `CategoryGuidePanel`. The Generation panel moved to `src/features/generation/` in Phase 6. Helpers: `assetQuery.ts` (filters, counts, `unusedFileKeys`, `copyInputs`), `hooks.ts`, `AssetThumb`, `PanelShell`, `AddNoteDialog`, `DeleteAssetDialog`, `useUploader`.
- **Primitives:** `InlineSelect`, `Pill` (moved to `components/ui`), `Checkbox` `hideLabel`, `SegmentedControl` `size`.

### Generation (Phase 6) — `src/features/generation/`, `src/lib/generation/`, `src/lib/server/generation/`
- **Catalog** (`config/providers_config.ts`): each `ModelInfo` has `endpoints[]` (`{ id, minImages, maxImages, imageField }`), `promptMaxChars`, fixed `input`, `aspect { field, values }`, and for video `{ durationField, durations, endImageField }`. `src/lib/models.ts` adds `findModel`, `pickEndpoint(model, imageCount)` (cuts to the model's maximum), `maxReferenceImages`, `modelForEndpoint`. Checked against fal's OpenAPI schemas.
- **Prompt Builder** (`src/lib/generation/promptBuilder.ts`, pure): `buildPrompt(input, maxChars)` → `{ prompt, shortened }`. Sections from `PROMPT_TEMPLATE`: task, request, category description, game (name, type, Platform Focus, description), "new version of" (Regenerate), reference images in order + consistency line, notes, described videos, loop line. Too long: notes are cut step by step, then the end. `promptInputFromRequest` maps a request to its input, so the server (which sends the prompt) and the panel's "Show prompt" build the same text.
- **Request** (`src/lib/schemas/generation.ts`): `generateRequestSchema` carries the ticked notes' text, images' file keys (must belong to the project), and videos' names, because asset records live in the browser until Phase 9.
- **Provider:** `GenerationProvider { submit(request) → jobId; check(endpointId, jobId) → queued | running | succeeded(output) | failed }` and `ProviderError` (safe message + status). `falProvider.ts` uses `@fal-ai/client` (`createFalClient`): uploads reference images to fal storage, `queue.submit / status / result`. `falRequest.ts` (pure): `falInput` (image field, aspect, duration as a string, loop end frame), `falOutput` (first image/video, safety filter), `falErrorMessage` (fal's own `detail` first, e.g. "User is locked…"). `getGenerationProvider()` returns null without `FAL_KEY`.
- **Cloudflare Workers AI** (second provider, added for free testing): `cloudflareProvider.ts` calls `POST https://api.cloudflare.com/client/v4/accounts/<CLOUDFLARE_ACCOUNT_ID>/ai/run/<@cf model>` with `Authorization: Bearer <CLOUDFLARE_API_TOKEN>` and a timeout. FLUX.2 models take multipart form data (prompt, width/height from `model.sizes`, `input_image_0…3`); FLUX.1 [schnell] takes JSON. Reference images are shrunk to `referenceMaxSide` (512) as PNG with `sharp` (`images.ts`). The answer (`{ result: { image: <base64> } }` or raw image bytes) is checked by its magic bytes (`cloudflareRequest.ts`, pure). Cloudflare is synchronous: `submit` returns `{ jobId: <new uuid>, file }` and `handleGenerate` stores the file at once (`storeGeneratedFile`), so the first status check finds it without the provider; `check` only reports a lost result. Errors pass on Cloudflare's own `errors[].message` (e.g. the daily allowance is used up).
- **Providers in general:** `Provider.envKeys` lists every variable a provider needs; `providerConfigured` requires all. `getGenerationProvider(id)` builds (and caches) the adapter for a provider, or null. Handlers get `providerFor(id)` and use the model's own provider. `GenerationProvider.submit` returns `SubmitResult { jobId, file? }`. Model pickers group models by provider (`modelOptions`, `SelectOption.group` → `<optgroup>`).
- **Outputs** (`outputs.ts`): the finished file is downloaded (https only, `PROVIDER_OUTPUT_HOSTS`, no redirects, `UPLOAD_RULES` type and size, streamed size cap) and stored as `<projectId>/<jobId>.<ext>`. `findSavedOutput` makes repeat checks idempotent.
- **Handlers** (`handlers.ts`, pure apart from provider/storage): `handleGenerate` (zod, available type, model supports it, key, project's own image keys, endpoint pick, prompt, read files, submit) and `handleJobStatus` (validates id/model/endpoint/project/type, returns the stored copy if there is one, else checks the provider and saves the output). Routes: `src/app/api/generate/route.ts`, `src/app/api/generate/[jobId]/route.ts`.
- **Browser:** `generationClient.ts` (`submitGeneration`, `checkGeneration`; `TransientCheckError` for checks to retry). `generationStore.ts` (localStorage `gcs-generations`, zod-validated on load): per-project thread of `GenerationJob`s and the panel's draft; `start`, `poll`, `pollDue`, `save` (creates the asset with lineage; a new version keeps the original's description, tags, and pins; video size/length probed first), `discard` (deletes unsaved files), `removeProject`. Jobs left in `submitting` after a reload become failed ("interrupted"). `hooks.ts`: `useGenerationDraft` (panel choice → project → app → config model), `useProjectJobs`, `useGenerationPoller` (mounted by the Workspace; checks due jobs every `POLL_TICK_MS`). `prepareGeneration.ts` (pure): turns the draft, ticks (in tick order), and model into the request, the input ids, hints, the reason Generate is unavailable, and the prompt preview. `regenerate.ts` `setUpRegeneration(asset)` ticks inputs + pins and sets the draft.
- **UI:** `GenerationPanel` (thread + composer), `GenerationEntry` (request bubble with category/output/model/reference pills; pending tile; error with Try again/Remove; result with Save to library / Use as reference / Regenerate / Discard), `GenerationComposer` (references strip, Category/Output/Model/Shape or Length, Seamless loop, Instructions (Ctrl/⌘+Enter), hints, Generate (`signal` button), Show prompt). Project Settings → Generation picks a model per output type (`settings.modelOverrides`).

### Promotional materials (Phase 6b) — `config/promo_config.ts`, `src/features/promo/`, `src/lib/server/copy/`
- **Draft and jobs:** `GenerationDraft` adds `purpose`, `promoTypeId`, `formatId`, `platformId`, `copyKindId`; `normalizeDraft` (pure) makes stored choices valid for the purpose and promo type (`outputTypesFor`). Jobs add the same fields plus `outputText` (ad copy). `generateRequestSchema` adds `promo` (`{ type, format, platform, cta }` as text). `prepareGeneration` returns `request: { kind: 'generate' | 'copy', body }`.
- **Catalog:** new output types `video` (commercials) and `text` (ad copy); aspect `4:5`. An endpoint can be limited to output types (`for`) and override the model's `aspect` (Kling text-to-video: 16:9/9:16/1:1). `pickEndpoint(model, n, outputType)`; `makesExactly` tells the panel when the export will crop. Anthropic models (Opus 5.5 default, Sonnet 5.5, Haiku 5.5) produce `text`.
- **Prompts:** `buildPrompt` writes promo prompts (`PROMO_PROMPT`: task, type description, format, platform, references "as they are", no text in images); `buildCopyPrompt` writes ad copy prompts (`COPY_PROMPT`). Both pure, shared with "Show prompt".
- **Ad copy:** `POST /api/copy` (`src/app/api/copy/route.ts`) → `handleCopy` (zod `copyRequestSchema`, text model, key, project's own image keys, up to 4 images shrunk to 1024 px JPEG with `jpegWithin`) → `TextProvider.write` (`anthropicProvider.ts`: `@anthropic-ai/sdk` `beta.messages.create`, effort low, server-side refusal fallbacks for Opus/Sonnet, `output_config.format` JSON schema for the composer's `overlay` kind; refusal / max_tokens / empty answers map to clear errors). `getTextProvider()` returns null without `ANTHROPIC_API_KEY`. Synchronous: the store marks the job succeeded with `outputText`.
- **Ad Composer:** `adLayout.ts` (pure: `coverCrop`, `wrapLines`, `planAd` → shades, text lines, button), `drawAd.ts` (canvas at the format's full size in the app's fonts from CSS variables; PNG/JPG blob; download), `adComposerStore.ts` (`gcs-ad-composer`, per project), `AdComposer.tsx` (in `PreviewPanel` via "Compose ad"). Saving uploads the blob and adds a Promotional image whose lineage is the source image.
### Game build and Device Preview (Phase 7) — `src/game/`, `src/lib/game/`, `src/features/play/`, `src/features/preview/`, `src/lib/server/play/`
- **Manifest** (`src/lib/game/manifest.ts`, pure): `buildManifest(project, assets)` lists game-purpose images with a category (generated first, then newest), with each file's same-origin URL and key, the resolved UI profiles (`resolveProfiles`: project overrides over `UI_PROFILE_DEFAULTS[platformFocus]`), and a content `revision` (FNV hash). `gameManifestSchema` (zod) checks it everywhere.
- **Sync** (`manifestSync.ts`, mounted by the Workspace): when the revision changes it waits `MANIFEST_SYNC_DELAY_MS`, then `PUT /api/play/<id>/manifest`, then posts `{ projectId, revision }` on the `BroadcastChannel` `gcs-play`. `useManifestSyncStore` tracks syncing / ready / failed and whether the game was built this session.
- **Server** (`src/lib/server/play/`): `handlePutManifest` (safe id, schema, project id matches, every asset an image key of this project with `url === fileUrl(key)`) and `handleGetManifest` (404 "not built" when missing or unreadable). `ManifestStore` keeps `.local-storage/manifests/<id>.json` (atomic write); Phase 9 moves it to the database. Routes: `src/app/api/play/[projectId]/manifest/route.ts` (PUT) and `src/app/play/[projectId]/manifest.json/route.ts` (GET).
- **/play page** (`src/app/play/[projectId]/page.tsx` → `PlayView`): reads `?profile` and `&safe` (`playParams.ts`, pure), else detects the profile (coarse pointer without hover → mobile). It applies safe areas as padding (the query's, or `env(safe-area-inset-*)` on real phones), shows a rotate screen when the locked orientation doesn't match, loads the template from the registry, mounts it, and on a channel message refetches the manifest and calls `update()`. Data attributes (`data-state`, `data-profile`, `data-assets`, `data-revision`) report what's running. `AppChrome` hides the nav rail on `/play/`.
- **Templates** (`src/game/types.ts`, `registry.ts`): `GameTemplate.mount(parent, { manifest, profile, onReady, onScore }) → { update, destroy }`, loaded with a dynamic import per `GAME_TEMPLATE_FOR_TYPE`. `phaser2d` (Phaser 4): `plan.ts` (pure: `pickRoles`, `shownAssets`, `fitScale`, `coverScale`, `spawnPoints`, `steer`, `joystickVelocity`) and `PlayScene.ts` (arcade physics; player, obstacles as a static group, bobbing collectibles that respawn, HUD and controls hint sized by the profile, floating joystick, tap or click to move, keyboard). The logical size follows the profile's orientation (720×1280 or 1280×720) with `Scale.FIT`. `update()` restarts the scene, or rebuilds the game if the orientation changed.
- **Device Preview** (`DevicePreviewPanel.tsx`): view switch, phone and window presets, rotate, reload (remounts the iframes), open in a new tab. Frames render only after the first manifest write. `DeviceFrames.tsx` (iframes with `sandbox="allow-scripts allow-same-origin"`, the phone's bezel and notch, the window's title bar), `ScaledFrame.tsx` (ResizeObserver → `frameScale`), `devicePreviewStore.ts` (`gcs-device-preview`, per project, zod-checked).
- **Project Settings → Platforms → Game UI profiles** (`GameProfilesSection.tsx`): every value has "Default (…)" that follows Platform Focus; stored as `settings.gameProfiles` (partial overrides, defaulting to empty for older projects).

### Export (Phase 8) — `src/lib/export/`, `src/features/export/`, `src/game/runtime/`, `config/export_config.ts`
- **Settings:** `settings.export` (partial `exportSettingsSchema`); `resolveExportSettings` fills defaults (targets from Platform Focus, IDs `com.example.<idPart(name)>`, version 1.0.0, build 1, background `#14111c`).
- **Checklist** (`checklist.ts`, pure): `storeChecklist(settings, assets)` → per target `CheckItem[]` (pass / warn / fail with a fix). Screenshots are found by size among Promotional images (`iosScreenshots`, `playScreenshots` for Store listing art, `featureGraphics`). `worstStatus` sums a card.
- **Runtime:** `scripts/build-game-runtime.mjs` (esbuild, iife, minified) bundles `src/game/runtime/<template>.ts` → `public/game-runtime/<template>.js` (gitignored, `predev` / `prebuild`). `boot.ts` mirrors PlayView without React: fetches `./game-manifest.json`, picks the profile, applies `env(safe-area-inset-*)`, shows a rotate overlay, mounts the template, and registers `./sw.js` when the page says so.
- **Bundles** (`bundle.ts` + `templates.ts`, pure): `webBundleFiles` (index.html with the PWA links, game.js, the manifest with relative `assets/<file>` URLs, asset files, manifest.webmanifest, icons, and a cache-first `sw.js` listing every file under a content-keyed cache name) and `nativeProjectFiles` (`www/` = the same game without the service worker, Capacitor `package.json` with setup scripts and `engines.node >= 24`, `capacitor.config.json`, `app-settings.json` + `apply-app-settings.mjs` (regex patches of project.pbxproj, Info.plist, build.gradle, AndroidManifest), `assets/` icon and splash sources, README).
- **Browser packaging** (`runExport.ts`): fetches the runtime and files, draws icons and splash on canvases (cover, maskable at 80%, background color when no image), zips with `fflate` into a folder named after the zip, and downloads it. `buildExportFiles` is separate for tests.
- **Screenshot capture** (`captureScreenshots.ts`): `RunningGame.snapshot()` (Phaser `renderer.snapshot`) is exposed by PlayView as `window.gcsSnapshot`. The Device Preview calls it on the phone iframe, letterboxes the frame into each `CAPTURE_SIZES` size (turned for landscape), uploads them, and adds Promotional Store listing art assets.
- **UI:** `ExportSection.tsx` in Project Settings (Export tab enabled), the Device Preview's camera button.

### Persistence, backend hardening, deployment (Phase 9) — `prisma/`, `src/lib/server/data/`, `src/lib/data/`, `config/data_config.ts`
- **Database:** Postgres through Prisma 7 (`prisma/schema.prisma`, client generated to `src/generated/prisma`, gitignored, `postinstall`), with the `pg` driver adapter for both Neon and local. `src/lib/server/db.ts` `getDb()` is one client per process; without a real `DATABASE_URL` it throws `DatabaseNotConfiguredError` and routes answer 503 with how to fix it. Tables: `Project` (settings as JSON), `Asset` (file and lineage as JSON, `fileKey` copied out for "still in use?"), `GameManifest`, `UserDocument` (one JSON document per synced UI store), `UsageEvent` (rate limits). Every row has `ownerId` (`OWNER_ID`; accounts later). Rows are validated with the app's zod schemas when read; unreadable rows are skipped and counted, as before. Local DB: `npm run db:local` (`prisma dev`, PGlite, no Docker); migrations: `npm run db:migrate` / `db:deploy`.
- **Server repositories** (`src/lib/server/data/`): `createDbProjectRepository` and `createDbAssetRepository` implement the same `ProjectRepository` / `AssetRepository` interfaces as the browser ones, scoped to an owner. Creating an asset with a file checks on the server that the key is valid and the file exists in storage, and takes the size and type from storage (the key may name another project, because duplicated projects share files). `createDocumentStore`, `createUsageGuard` (`claim(kind)` counts the last minute and 24 hours, records the request, or returns the limit message), `createDbManifestStore`, `importLocalData`. `http.ts` `handle(request, run)` gives each route its owner-scoped context and maps errors (404 not found, 400 invalid, 503 not configured or unavailable).
- **Routes:** `/api/projects` (+ `/[id]`, `/[id]/duplicate`), `/api/assets` (one or `{ assets }`), `/api/assets/[id]` (PATCH, strict `assetPatchSchema`), `/api/assets/delete`, `/api/state/[name]` (allowlisted `SYNCED_DOCUMENTS`, ≤ 2 MB), `/api/import`, `/api/storage`, `/api/unlock`. Generation and Claude routes now run through `handle` and call `claim` right before a provider is paid (429 otherwise).
- **Browser:** `apiJson` (`src/lib/data/apiClient.ts`) sends small saves (≤ `KEEPALIVE_MAX_BYTES`) with `keepalive`, so a change still lands when the user leaves the page right away (falling back to a normal request if the browser's 64 KB keepalive budget is full). Uploads transfer `UPLOAD_CONCURRENCY` files at a time; records are still created in the order picked. `apiProjectRepository` / `apiAssetRepository` (`src/lib/repositories/`) replace the localStorage ones in the stores. `serverStateStorage` (`src/lib/data/serverStorage.ts`) is a zustand `persist` storage on `/api/state/<name>` for the layout, app settings, generation, selection, Device Preview, and Ad Composer stores: debounced writes, flushed when the page hides, and **no writes for a store until its saved state has been read** (so defaults never overwrite the database). Appearance (`uiStore`) and the last-open project stay in localStorage. `localImport.ts` `ensureLocalImport()` runs once before any read: a browser with Phase 3–8 data and an empty database sends it to `/api/import` (ids and dates kept; disk files copied to R2), then records `gcs-imported`. The old localStorage is left untouched.
- **Files:** `StorageService` gained `signUpload` and `signDownload`. `r2StorageService.ts` (aws4fetch, SigV4): presigned PUT with the type and exact size signed, presigned GET; `GET /api/files/<key>` redirects to it (cached a little less than the link lives). `diskStorageService` signs uploads to `PUT /api/uploads/local/<key>?token=` (HMAC of key, type, size, expiry; size enforced while streaming). `getStorageService()` picks R2 when its four values are set and `FILE_STORAGE` isn't `disk`. Uploads: `POST /api/uploads { projectId, mimeType, size }` → `{ key, url, headers }`, then the browser PUTs the file. `DELETE /api/files/<key>` refuses a file an asset still uses (409). Images drawn on canvases (Ad Composer, Phaser) load with `crossOrigin = 'anonymous'`; the bucket needs the CORS policy in `R2_CORS_RULES`.
- **Access password** (`src/proxy.ts`, `src/lib/server/access.ts`, `/unlock`): when `APP_PASSWORD` is set, pages redirect to `/unlock` and APIs answer 401 until the browser has the `gcs-access` cookie (an HMAC of a fixed label keyed by the password, httpOnly, 30 days). Unset, the app is open (local development).
- **Tests:** `scripts/e2e-server.mjs` starts a `prisma dev` database (`E2E_DB` ports, kept below 49152 because Hyper-V reserves changing port blocks above it; retried if a stale lock stops it), waits for a query, applies migrations (`migrate deploy`, never a reset: Prisma refuses resets from AI agents without the user's consent, and per-test owners make them unnecessary), then `npm run dev`, as one process tree Playwright stops (`taskkill /T` on Windows). The server runs with `FILE_STORAGE=disk` and `E2E_OWNER_COOKIE=1`; `tests/e2e/fixtures.ts` gives every test (page and standalone `request`) a random owner cookie, so parallel tests start empty. `persistence.spec.ts` checks that a second browser sees the same project, asset, and layout.
- **Deploy (Vercel):** `npm run vercel-build` = generate + `prisma migrate deploy` + build. Env: `DATABASE_URL` (Neon pooled), the R2 values, provider keys, and `APP_PASSWORD`.

### Polish & QA (Phase 10)
- **Small screens:** `COMPACT_WORKSPACE_QUERY` (`config/panel_config.ts`, below 1024px) is read with `useMediaQuery` (`src/lib/useMediaQuery.ts`, `useSyncExternalStore`; the server render assumes desktop). Below it, `Workspace.tsx` renders `CompactWorkspace.tsx` instead of dockview: a tab strip in `COMPACT_PANEL_ORDER` and one panel from `STANDALONE_PANELS` (`panelRegistry.tsx`, the same components without dockview props). The chosen panel is `uiStore.compactPanel` (localStorage, per browser). The saved dock layout isn't touched, so widening the window restores it. The Layout and Window menus are hidden there. Below Tailwind's `sm`, `NavRail` is a bottom tab bar (`max-sm:` styles; `AppChrome` is `flex-col-reverse`), the theme switcher moves to Settings only, and toasts sit above the bar.
- **Keyboard:** a "Skip to content" link is the first Tab stop (`AppChrome`, target `MAIN_CONTENT_ID`). `useRegionCycling` (`src/components/shell/useRegionCycling.ts`, mounted by `AppChrome`): F6 / Shift+F6 move focus between regions. A region is an element marked with `REGION_PROPS` (nav rail, section header, page content, the compact tab strip and panel) or a dockview group (`DOCK_DOM.group`). A region that contains other regions counts only for its own controls. Focus lands on the current item (`aria-current`, the selected tab, a group's focusable tab) or the first control. dockview's own tabs already have roving tabindex and arrow keys. Text fields and menu items now show the 2px focus ring instead of only a border-color change.
- **Contrast:** `CONTRAST_PAIRS` / `CONTRAST_MIN` (`config/theme_config.ts`) list the token pairs that must reach WCAG AA. `tests/unit/contrast.test.ts` checks them in both themes and every accent strength (`src/lib/theme/contrast.ts`). The light theme's `fg-faint`, `signal`, `danger`, and `warning` were darkened to pass.
- **Loading and errors:** `Skeleton` / `SkeletonGroup` (`src/components/ui/Skeleton.tsx`, `role="status"`, pulse only with motion allowed) are used on Workspace, Projects, and Project Settings while data loads. The project and asset stores keep `error`: `load()` still rejects (callers like delete and duplicate need that), and `ensureLoaded()` is the page version that never rejects. `useLoadProjectData` / `useProjectDataError` / `retryProjectData` (`src/features/projects/projectData.ts`) feed `LoadErrorState` (`src/components/shell/LoadErrorState.tsx`: the error's own message plus Try again). The Workspace also waits for assets before showing panels, so an empty board never looks like lost data. `serverStateStorage` shows one toast if saved state can't be read, and one when a save fails. Network and 5xx failures are retried every `DOCUMENT_SAVE_RETRY_MS`, then a "Changes saved" toast follows. A 4xx answer isn't retried.
- **Undo:** `withUndo` (`src/lib/undo.ts`) removes the item from view at once and shows a toast with Undo for `UNDO.windowMs`. The real change (`commit`) runs when the toast closes (timer, Dismiss, pushed out by newer toasts, or `pagehide`). Undo puts the item back in place. A failed commit also puts it back, with a toast. Used by `assetStore.removeWithUndo`, `deleteProjectWithUndo` (`projectAssets.ts`), preset deletion (`layoutStore.restoreUserPreset`), and `generationStore.discard`. Toasts gained `action`, `durationMs`, and `onClose`. Keyboard focus pauses a toast's timer, and so does the pointer on toasts with an action. Files of assets still inside an Undo window count as in use. Because a commit may start as the page closes, the server now does a delete's file cleanup in the same request: `POST /api/assets/delete` and `DELETE /api/projects/<id>` remove the files no remaining asset uses (`projectFileKeys`, `assetFileKeys`, `isFileUsed`). The project DELETE is also sent first.
- **Tests:** unit `polish.test.ts` (toast actions, `withUndo`, asset undo incl. shared files, load errors, preset restore, `compactPanel`) and `contrast.test.ts`. e2e `core-flows.spec.ts` (for Mobile First and Web First: references → generate (mocked) → save → the asset runs on the phone and in the desktop window, in the focus's order). e2e `polish.spec.ts` (small screens, skip link and F6, load error and retry, asset Undo). The fal.ai mock moved to `tests/e2e/mocks.ts`. `closeToasts(page, route?)` (helpers) ends Undo windows in tests that check deletes on the server.

- **Preset mode:** the registry's `GenerationPanelView` passes `clearMode` (`api.updateParameters({ mode: undefined })`), so the Promote preset's `mode: 'promo'` is applied once.

---

## 1. High-Level Overview

```
┌──────────────────────────── Browser (Next.js client) ────────────────────────────┐
│  AppShell ─ NavRail ─ Routes (/workspace, /projects, /settings)                   │
│  Workspace: dockview panels ← panelRegistry ← config/panel_config.ts              │
│  Zustand stores: uiStore · projectStore · selectionStore · generationStore        │
│  Repositories (client): ProjectRepository · AssetRepository · LayoutPresetRepo    │
└───────────────────────────────┬───────────────────────────────────────────────────┘
                                │ fetch / SSE
┌───────────────────────────────▼──────────── Next.js server (API routes) ──────────┐
│  /api/projects · /api/assets · /api/uploads · /api/generate · /api/jobs/:id       │
│  /api/presets · /api/settings                                                     │
│  Services: PromptBuilder · GenerationService · StorageService · JobRunner         │
│  Provider adapters: GenerationProvider (image / video / text)                     │
└───────┬───────────────────────────┬──────────────────────────────┬───────────────┘
        │ Prisma                    │ S3 API                       │ HTTPS
   Neon (PostgreSQL)          Cloudflare R2                  fal.ai (more later)
```

## 2. Tech Stack

Next.js (App Router) + TypeScript · Tailwind CSS (theme tokens as CSS variables) · dockview · Zustand · Zod · Prisma + Neon Postgres · Cloudflare R2 (S3-compatible) · fal.ai · Vitest + Playwright. Hosted on **Vercel**. **Single-user** in V1 (no auth).

**Games built with the suite:** HTML5/web game templates chosen by the project's `gameType`: 2D → Phaser (V1), 3D → Three.js/Babylon.js (after V1) · Capacitor for iOS/Android packaging · PWA manifest + service worker for installable web games.

## 3. Directory Layout (planned)

```
config/                      # ALL literal values (Config Paradigm)
docs/dev_notes/              # Documentation + Plans/
prisma/schema.prisma         # DB schema (Phase 9)
game-templates/              # Starter HTML5 games, one per game type (Phase 7)
  2d-phaser/                 # V1
  (3d-…/)                    # after V1
public/                      # Static assets (icons, logos)
src/
  app/                       # Next.js routes
    layout.tsx               # Root layout, ThemeProvider, AppShell
    workspace/page.tsx
    projects/page.tsx
    projects/[id]/settings/page.tsx
    settings/page.tsx
    play/[projectId]/        # Serves a project's game build + manifest.json (Phase 7)
    api/…/route.ts           # API route handlers
  components/
    shell/                   # AppShell, NavRail, TopBar
    ui/                      # Primitives (Button, Checkbox, Select, Modal…)
  features/
    workspace/               # dockview host, panelRegistry, preset manager
    panels/                  # AssetLibrary, ReferenceBoard, Generation, Preview, Inspector, CategoryGuide
    projects/                # Project list, cards, project settings
    settings/                # App settings sections
    assets/                  # Asset types, hooks
    generation/              # Generation client hooks, job status
    device-preview/          # Phone frame, desktop window frame, device presets (Phase 7)
    export/                  # Platform settings, export UI, store-readiness checklist (Phase 8)
  stores/                    # Zustand stores
  lib/
    repositories/            # Repository interfaces + localStorage/API implementations
    schemas/                 # Zod schemas shared by client and server
    theme/                   # ThemeProvider, token → CSS variable mapping
  server/
    services/                # PromptBuilder, GenerationService, StorageService, JobRunner,
                             # ManifestBuilder, GameBuildService, ExportService (web/PWA + Capacitor)
    providers/               # GenerationProvider interface + adapters
    db/                      # Prisma client
tests/                       # Vitest unit + Playwright e2e
```

## 4. Config Paradigm

Every literal value lives in `config/*.ts` and is imported through the `@config/*` alias. See the plan §5 for the file list. Each exported value should have a comment naming where it is used (the same convention as `config/EXAMPLE - *.ts`). The `EXAMPLE - *` files come from another project and are style references only.

## 5. Core Domain Model (planned)

| Entity | Key fields |
|---|---|
| **Project** | id, name, description, coverAssetId, tags[], **gameType** (`2d`\|`3d`; `3d` is Coming Soon), **platformFocus** (`mobile_first`\|`web_first`), **uiProfiles** { mobile, desktop } (per-project overrides of the defaults in `config/game_platform_config.ts`), **platforms** { appName, bundleId, applicationId, version, iconAssetId, splashAssetId, orientation, targets[] (`web`\|`ios`\|`android`) }, settings (defaultCategory, providerOverrides, customCategories[]), createdAt, updatedAt, archived |
| **Asset** | id, projectId, name, **purpose** (`game`\|`promo`), kind (`text`\|`image`\|`video`\|`video_loop`; later `sprite_sheet`, `rig_animation`), categoryId (game assets) or **promoTypeId** + **formatId** (promo assets), tags[], content (text) or fileKey, thumbnailKey, source (`uploaded`\|`generated`), pinnedReferenceIds[], lineage { jobId, inputAssetIds[] } |
| **Category** | id, label, aiDescription, builtIn (bool), projectId (null for built-in) |
| **LayoutPreset** | id, name, builtIn, dockviewJson, isDefault |
| **GenerationJob** | id, projectId, purpose, categoryId or promoTypeId + formatId, outputKind, modelId, inputAssetIds[], chatMessage, builtPrompt, provider, model, status (`queued`\|`running`\|`succeeded`\|`failed`), outputAssetIds[], **cost** (when the provider returns it; groundwork for the post-V1 Costs & Revenue section), error, timestamps |
| **ExportJob** | id, projectId, target (`web`\|`ios`\|`android`), status, artifactKey (.zip in storage), checklistResults, timestamps |
| **AppSettings** | theme, density, defaultPresetId, defaultModels (per output kind), … |

**Built-in categories** (from `config/asset_categories_config.ts`):
- **Character**: the player, NPCs, and enemies.
- **Item**: assets a player may collect, hold, and wear.
- **Object**: assets that exist in the game world.
- **Setting**: areas or whole game worlds. Settings give context when generating other assets, and are sometimes used as backdrops.

**Promo types** (from `config/promo_config.ts`; each has an `aiDescription` like a category): Image Ad, Commercial / Trailer, Social Post, Store Listing Art, Key Art / Poster, Ad Copy. **Format presets**: 1:1, 4:5, 9:16, 16:9, and the store asset sizes.

**Output kinds** (from `config/generation_config.ts`): `image` and `video_loop` are available in V1. `sprite_sheet`, `rig_animation`, and others are listed with `available: false` and show as "Coming Soon".

## 6. State Management

- **uiStore**: theme, nav collapsed, active layout preset, open modals.
- **projectStore**: the active project and the project list cache.
- **selectionStore**: per project, the set of asset IDs ticked for generation (the Reference Board checkboxes). The Generation panel reads from it.
- **generationStore**: active jobs, chat thread, job status updates.

Panels never talk to each other directly. They share state through these stores, which keeps panels movable and independent.

## 7. Persistence Strategy

Data access goes through **repository interfaces** (`ProjectRepository`, `AssetRepository`).
- Phases 2–8: localStorage implementations (fast iteration, no backend needed).
- ✅ Phase 9: API-backed implementations in the browser and Prisma/Postgres implementations of the same interfaces on the server, swapped in without UI changes. Layout presets, app settings, and the other persisted stores use one database document per store (`UserDocument`) through a zustand storage adapter instead of separate repositories: they're whole-state documents only this UI edits, so per-row tables would add code without adding queries. Generation records for limits are the server's own `UsageEvent` rows. See §0 "Persistence".

## 8. Asset Generation Pipeline

**Implemented in Phase 6 for game assets** (see §0 "Generation"). How it differs from the plan below: the server keeps no job records. fal's request id is the job id, the browser keeps the thread and polls `GET /api/generate/<jobId>`, and finished files are copied into storage under the job id. The client sends the references' content rather than ids (records are in the browser until Phase 9). The provider interface is `submit` / `check`. Purpose, promo types, and formats arrive in Phase 6b.

1. **Select:** the user ticks text and image/video items on the Reference Board, which updates `selectionStore`.
2. **Configure:** in the Generation panel, the user picks a **purpose** (Game Asset | Promotional). Next comes a category (game) or a promo type + format (promo), then the output kind, a **model** (from the fal.ai catalog in `config/providers_config.ts`, filtered by output kind), and an optional chat message.
3. **Submit:** the client sends `POST /api/generate` with `{ projectId, purpose, categoryId | (promoTypeId, formatId), outputKind, modelId, inputAssetIds, chatMessage }`.
4. **Build prompt:** `PromptBuilder` (a pure function) loads the inputs and the category's or promo type's `aiDescription`. For promos it also adds project context (name, description, Platform Focus) and the format's aspect ratio. Then it applies templates from `config/generation_config.ts`. It returns a provider-neutral `GenerationRequest` (text prompt + reference media list).
5. **Execute:** `GenerationService` resolves the model to its provider adapter (the **fal.ai** adapter in V1, which uses the fal queue API), and `JobRunner` runs it asynchronously.
6. **Report:** job status goes to the client by polling or SSE (`/api/jobs/:id`).
7. **Store:** outputs are uploaded via `StorageService` and saved as new Assets whose `lineage` links them to the job and its inputs.

`GenerationProvider` interface (planned):
```ts
interface GenerationProvider {
  id: string;
  supports: OutputKind[];
  generate(req: GenerationRequest): Promise<ProviderJobHandle>;
  poll(handle: ProviderJobHandle): Promise<ProviderJobResult>;
}
```

### Promotional materials (Phase 6b)
- Promos use the same pipeline. Only the purpose, the type description, and the format differ.
- **Ad Copy** (text output) goes to a **text provider adapter**. This is the **Claude API** (confirmed). The adapter uses the same `GenerationProvider` interface with `supports: ['text']`.
- **Ad Composer** (client-side, canvas): puts headline, tagline, and call-to-action text over a generated image using layout templates from `config/promo_config.ts`. It exports PNG/JPG, and the result is saved as a new promo Asset whose lineage covers the base image and the copy assets.
- Commercials in V1 are single-shot video generations at the chosen format. Multi-scene trailer assembly comes after V1.

## 8b. Game Runtime, Device Preview & Export (App Initial Description item 3)

**Game build:** each project has a game built from the template that a **template registry** maps from its `gameType` (`game-templates/2d-phaser/` in V1). Each template keeps its gameplay code in a separate module from the asset-loading/UI-profile shell, so AI-written gameplay code (after V1, using the Claude API) can be swapped in without changing the preview or export code. The build is served as a static bundle at `/play/<projectId>`. `ManifestBuilder` writes `/play/<projectId>/manifest.json`, which lists the project's assets (id, category, kind, URL, tags). The game loads its assets from this manifest, so newly generated assets show up without code changes.

**UI profiles:** the game shell picks a `mobile` or `desktop` profile using form factor, orientation, and pointer type. The query parameter `?profile=mobile|desktop` can force one, and the Device Preview uses it. Each profile holds control scheme, HUD density, hit-target size, safe-area handling, and orientation lock. Defaults come from `config/game_platform_config.ts` and depend on `platformFocus`. Per-project overrides are saved in `Project.uiProfiles`.

**Device Preview:** sandboxed iframes of `/play/<projectId>?profile=…`, shown inside a phone frame (sized from device presets: viewport, DPR, safe areas) and a desktop-window frame (resolution presets). When assets change, the manifest is rebuilt and the preview iframes reload.

**Export (`ExportService`):**
- `web`: static bundle + PWA manifest + service worker → .zip
- `ios` / `android`: Capacitor project around the same bundle (app name, bundle/application ID, icons, splash, orientation from `Project.platforms`) → .zip that opens in Xcode / Android Studio
- Store-readiness checks run first and are saved on the `ExportJob`.
- Automated signing, cloud builds, and store submission are out of scope for V1.

## 9. API Surface (planned)

| Route | Methods | Purpose |
|---|---|---|
| `/api/projects` ✅ | GET, POST | List/create projects |
| `/api/projects/:id` ✅ | GET, PATCH, DELETE | Read/update/delete a project (incl. project settings); delete cascades to assets and the manifest |
| `/api/projects/:id/duplicate` ✅ | POST | Copy a project's record (`{ name }`); the browser copies its assets |
| `/api/assets` ✅ | GET, POST | List all of the owner's assets / create one or `{ assets: [...] }` (files checked in storage) |
| `/api/assets/:id` ✅ | PATCH | Update the patchable fields |
| `/api/assets/delete` ✅ | POST | Delete records `{ ids }` |
| `/api/state/:name` ✅ | GET, PUT, DELETE | A synced store's saved state |
| `/api/import` ✅ | POST | Move a browser's Phase 3–8 data into an empty database |
| `/api/storage` ✅ | GET | File storage in use, saved-state size, usage in the last 24 hours and limits |
| `/api/unlock` ✅ | POST | Check the access password, set the cookie |
| `/api/uploads` ✅ | POST | `{ projectId, mimeType, size }` → a signed upload link `{ key, url, headers }` (Phase 9; R2, or `/api/uploads/local/<key>` on disk) |
| `/api/files/<key>` ✅ | GET, DELETE | R2: redirect to a signed link; disk: stream (single byte ranges, `nosniff`, immutable cache) / delete it (409 while in use) |
| `/api/generate` ✅ | POST | Check the request, build the prompt, upload the ticked images to fal, queue the job → `{ jobId, endpointId, prompt, promptShortened, imagesSent }` |
| `/api/generate/:jobId` ✅ | GET | Job status (`?model&endpoint&project&type`); on success the file is stored and returned as `{ status: 'succeeded', file }` |
| `/api/copy` ✅ | POST | Ad copy (or the Ad Composer's text) from Claude → `{ text, ad?, prompt, imagesSent }` |
| `/api/providers/status` ✅ | GET | Which provider keys are set (booleans only) |
| `/play/:projectId` ✅ | GET | Running game build (+ `manifest.json`) for previews |

Layout presets and app settings are saved through `/api/state/:name` rather than their own routes. Exports are built in the browser (Phase 8), so there are no export routes.

## 10. Security

- Provider API keys are kept server-side only (`.env`). They are never sent to the client.
- Uploads are checked for type and size (limits in config). ✅ Phase 5: an allowlist of image/video types (no SVG), server-made file keys validated on every request, a second path check in the disk storage, `X-Content-Type-Options: nosniff` on served files. ✅ Phase 9: uploads go straight to storage with links that sign the key, type, and exact size; asset creation re-checks the file in storage; files still in use can't be deleted.
- ✅ Phase 9 access: no accounts in V1, so a deployed site is protected by `APP_PASSWORD` (proxy + httpOnly HMAC cookie). Every row is scoped by `ownerId`, ready for accounts.
- ✅ Phase 9: generation, Claude, and upload requests are rate-limited and capped per day in the database (`USAGE_LIMITS`), so the limits hold across serverless instances; a refused request never reaches a provider.
- Generation endpoints are rate-limited and cost-capped (Phase 9). ✅ Phase 6: the browser runs at most `GENERATION_LIMITS.activeJobsMax` jobs per project; reference keys must belong to the request's project; job ids, models, and endpoints are checked against the catalog when polling; provider files are fetched only over https from `PROVIDER_OUTPUT_HOSTS`, without redirects, and are checked for type and size like uploads.
- Zod validation on all API input.

## 11. Environment Variables (planned; mirror in `.env.example`)

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Postgres connection string (required from Phase 9): Neon's pooled URL, or the `npm run db:local` URL |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` | Cloudflare R2 storage (Phase 9). All four set → files go to R2; otherwise the local disk |
| `FILE_STORAGE` | Optional; `disk` forces the local disk (e2e tests) |
| `APP_PASSWORD` | Access password for a deployed site (Phase 9); empty = open |
| `FAL_KEY` | fal.ai API key (used from Phase 6). The fal account also needs a balance; a locked account's reason is shown in the Generation thread |
| `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` | Cloudflare Workers AI (optional second image provider with a free daily allowance). The account ID is the same as `R2_ACCOUNT_ID`; the token uses the "Workers AI" template |
| `ANTHROPIC_API_KEY` | Claude API for promo ad copy (Phase 6b) and AI gameplay coding (after V1). Added to `.env.example` in Phase 6b |

## 12. Change Log

- 2026-12-07: Removed the "Match system" theme (Light and Dark remain; Dark is the default, and saved "system" choices become Dark). Removed `resolveTheme.ts` and `SYSTEM_LIGHT_QUERY`. Added the controller logo as the browser tab icon and the home-screen icon (`config/brand_config.ts`, `src/lib/brand/logoSvg.ts`, `src/app/icon.tsx`, `src/app/apple-icon.tsx`).

- 2026-12-05: **Phase 10 implemented**: small-screen Workspace (one panel at a time) and phone bottom nav, skip link and F6 region cycling, stronger focus rings, automated contrast checks (light theme colors adjusted), loading skeletons, load-error states with Try again, saved-state failure toasts with retry, Undo for deleting assets, projects, and layout presets and for discarding results (server-side file cleanup on delete), new unit and e2e tests. Fixed: the last-open project was forgotten when a page first loaded (a store change written before the saved value was read).

- 2026-12-01: **Phase 9 implemented**: Prisma 7 + Postgres (Neon / `prisma dev`), server repositories behind the existing interfaces, API routes for projects, assets, synced UI state, import, and storage status; stores switched to the API; one-time move of browser data into the database; R2 storage with signed uploads and downloads (disk fallback with signed local uploads); manifests in the database; usage limits on generation, Claude, and uploads; access password (`src/proxy.ts`, `/unlock`); Settings → Storage rebuilt around the database; e2e tests on their own database with per-test owners. New dependencies: `prisma`, `@prisma/client`, `@prisma/adapter-pg`, `pg`, `aws4fetch`.

- 2026-11-30: **Cloudflare Workers AI added as a second generation provider** (FLUX.2 [klein] 4B, FLUX.2 [dev], FLUX.1 [schnell]; images only). Providers can need several env vars; adapters are chosen per model; synchronous results are stored during submit; model pickers grouped by provider; `sharp` added for shrinking reference images. Unit tests for the Cloudflare request/response/error helpers, the adapter (with a fake fetch and real image resizing), provider selection, and immediate storage.
- 2026-11-30: **Phase 8 implemented**: export settings and store checklist, standalone game runtime (esbuild), web (PWA) and Capacitor 9 bundles built and zipped in the browser (`fflate`), Device Preview screenshot capture, App icon and Splash screen promo types. Unit tests (`tests/unit/export.test.ts`: settings, checklist rules, screenshot sizes, bundle contents, capture fit) and e2e tests (`tests/e2e/export.spec.ts`: the Web First export served from a folder passes Chrome's installability check and runs offline; the Mobile First export is a valid Capacitor project). The exported native project was also set up for real (`cap add android` / `ios`, assets, settings patch).
- 2026-11-30: **Phase 7 implemented**: game manifest (build, sync, server checks, GET at `/play/<id>/manifest.json`), template registry and the Phaser 4 starter 2D game, `/play/<id>` page (profiles, safe areas, orientation lock, hot reload over `BroadcastChannel`), Device Preview panel, Game UI profiles in Project Settings, `AppChrome` (no nav rail on /play). Unit tests (`tests/unit/game.test.ts`: profiles, manifest, routes, play parameters, starter game logic, preview scaling) and e2e tests (`tests/e2e/game.spec.ts`: assets in phone and desktop views with their profiles, rotate screen, one view at a time, hot reload without a page reload, /play before a build). E2E workers capped at 4 (`E2E_WORKERS`).
- 2026-11-30: **Phase 6b implemented**: Promotional mode (promo types, formats, platforms, CTAs), `video` and `text` output types, 4:5, Kling text-to-video for commercials, ad copy through `POST /api/copy` and Claude (`@anthropic-ai/sdk`), Ad Composer in Preview, promo type in the Inspector, promo Regenerate. Unit tests (`tests/unit/promo.test.ts`: config, normalizing, image ad / store art / commercial / ad copy requests, copy handler and Claude adapter with fakes, promo thread and saving, composer layout) and e2e tests (`tests/e2e/promo.spec.ts`: the Done-when flow with fal and Claude mocked, plus commercial and ad copy).
- 2026-11-30: **Phase 6 implemented**: model catalog with per-endpoint routing (checked against fal's OpenAPI schemas), Prompt Builder, `GenerationProvider` + fal.ai adapter (`@fal-ai/client`), `POST /api/generate` and `GET /api/generate/<jobId>`, output storage under the job id, `generationStore` (thread + draft, `gcs-generations`), Workspace poller, Generation panel (thread, composer, prompt preview), pinned references and Regenerate (Inspector), lineage model/prompt in the Inspector, Project Settings → Generation models, project delete clears the thread. Unit tests (catalog, fal input/output/errors, Prompt Builder, output saving, both handlers with a fake provider, `prepareGeneration`, the store's run → save → lineage) and e2e tests (3 of 10 notes + 3 of 10 images → saved Item with 6 inputs; missing inputs and provider errors) with fal mocked.
- 2026-11-29: **Phase 5 implemented**: asset model (zod), `AssetRepository` + localStorage implementation, `assetStore`, `selectionStore`, `StorageService` with a disk implementation, `POST /api/uploads` and `GET/DELETE /api/files/<key>` (byte ranges), real Reference Board / Asset Library / Preview / Inspector / Category Guide panels, the Generation panel's reference summary, project covers and asset counts, project duplicate/delete carrying assets and files, `config/assets_config.ts`, unit tests (repository, queries, selection, file keys, ranges, uploads, disk storage) and e2e tests (board → Generation, library + Inspector + cover, shared files on duplicate/delete, upload rules and ranges).
- 2026-11-29: **Phase 4 implemented**: App Settings (`src/features/settings/`) with Appearance (accent intensity via `data-accent`, density via `data-density` and Tailwind `--spacing`), Workspace (default layout, rename/delete), AI providers (`GET /api/providers/status`, fal.ai model catalog, default models via `appSettingsStore` + `resolveModel`), Storage (usage meter, reset layouts/settings), and About. New config files `app_settings_config`, `providers_config`, `generation_config`; `SegmentedControl` primitive; "Manage layouts…" in the Layout menu; unit tests (theme blocks, stores, models, provider status, storage) and e2e tests (appearance, section links, layouts, providers). Removed `SECTION_TEXT.settings`.
- 2026-11-28: Initial planned architecture written (no code yet).
- 2026-11-29: **Phase 3 implemented**: project model (zod), `ProjectRepository` + localStorage implementation, project store, Projects grid/list with search/sort/archive/duplicate/delete, Create Project (Game Type, required Platform Focus, tags), Project Settings (General, Categories, Generation, Platforms; Export Coming soon), Workspace project switcher and empty/not-found states, new config files (`projects_config`, `game_platform_config`, `asset_categories_config`), unit tests (repository, query, categories, tags) and e2e tests (create, list actions, settings persistence, workspace switching). Removed `COMING_SOON_TOAST` and `src/app/projects/ProjectsEmpty.tsx`.
- 2026-11-29: **Phase 2 implemented**: dockview Workspace with seven placeholder panels, declarative built-in presets (Generate, Review, Minimal, Playtest, Promote), user presets (save/update/rename/delete/default), auto-save and restore of the current layout, a "modified" signature check, the Layout and Window menus, the `Menu` primitive, the dock theme, unit tests (presets, signature, store) and e2e tests (default preset, Window menu + reload, preset switching, user preset lifecycle).
- 2026-11-29: **Phase 1 implemented**: app shell, NavRail, routes, config-driven theme pipeline with a pre-paint script, Zustand UI/toast stores, base primitives, `/ui-kit`, unit tests for the theme and e2e tests for navigation, theme persistence, and rail collapse.
- 2026-11-28: **Phase 0 implemented**: Next.js 16 / React 19 / TS 6.0 / Tailwind 4 scaffold, ESLint 10 + Prettier, Vitest + Playwright smoke tests, `.env.example`, and `config/site_metadata.ts`, `ui_config.ts`, `dev_config.ts`.
- 2026-11-28: Lead decisions recorded: fal.ai, single-user, Vercel + Neon + R2, dockview, video loops in V1 with other animation types marked Coming Soon, and the Character/Item/Object/Setting categories.
- 2026-11-28: Added item 3 (multi-platform games): platformFocus, UI profiles, game runtime, Device Preview, and web/Capacitor export. Added job cost tracking as groundwork for item 4 (Costs & Revenue, after V1).
- 2026-11-28: Added promotional materials: asset `purpose`, promo types/formats, the text provider, and the Ad Composer.
- 2026-11-28: Added `gameType` (2D/3D) and the template registry. Planned AI gameplay coding with the Claude API for after V1.

# App Software Architecture

**Last updated:** 2026-11-28
**Status:** *Planned.* No application code exists yet. This document describes the target architecture from `Plans/1 - Initial Development Plan.md`. Update it as each phase is built, and mark sections **Implemented** once they are.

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

## 3. Directory Layout (planned)

```
config/                      # ALL literal values (Config Paradigm)
docs/dev_notes/              # Documentation + Plans/
prisma/schema.prisma         # DB schema (Phase 7)
public/                      # Static assets (icons, logos)
src/
  app/                       # Next.js routes
    layout.tsx               # Root layout, ThemeProvider, AppShell
    workspace/page.tsx
    projects/page.tsx
    projects/[id]/settings/page.tsx
    settings/page.tsx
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
  stores/                    # Zustand stores
  lib/
    repositories/            # Repository interfaces + localStorage/API implementations
    schemas/                 # Zod schemas shared by client and server
    theme/                   # ThemeProvider, token → CSS variable mapping
  server/
    services/                # PromptBuilder, GenerationService, StorageService, JobRunner
    providers/               # GenerationProvider interface + adapters
    db/                      # Prisma client
tests/                       # Vitest unit + Playwright e2e
```

## 4. Config Paradigm

Every literal value lives in `config/*.ts` and is imported through the `@config/*` alias. See the plan §5 for the file list. Each exported value should have a comment naming where it is used (the same convention as `config/EXAMPLE - *.ts`). The `EXAMPLE - *` files come from another project and are style references only.

## 5. Core Domain Model (planned)

| Entity | Key fields |
|---|---|
| **Project** | id, name, description, coverAssetId, tags[], settings (defaultCategory, providerOverrides, customCategories[]), createdAt, updatedAt, archived |
| **Asset** | id, projectId, name, kind (`text`\|`image`\|`video`\|`video_loop`; later `sprite_sheet`, `rig_animation`), categoryId, tags[], content (text) or fileKey, thumbnailKey, source (`uploaded`\|`generated`), pinnedReferenceIds[], lineage { jobId, inputAssetIds[] } |
| **Category** | id, label, aiDescription, builtIn (bool), projectId (null for built-in) |
| **LayoutPreset** | id, name, builtIn, dockviewJson, isDefault |
| **GenerationJob** | id, projectId, categoryId, outputKind, modelId, inputAssetIds[], chatMessage, builtPrompt, provider, model, status (`queued`\|`running`\|`succeeded`\|`failed`), outputAssetIds[], error, timestamps |
| **AppSettings** | theme, density, defaultPresetId, defaultModels (per output kind), … |

**Built-in categories** (from `config/asset_categories_config.ts`):
- **Character**: the player, NPCs, and enemies.
- **Item**: assets a player may collect, hold, and wear.
- **Object**: assets that exist in the game world.
- **Setting**: areas or whole game worlds. Settings give context when generating other assets, and are sometimes used as backdrops.

**Output kinds** (from `config/generation_config.ts`): `image` and `video_loop` are available in V1. `sprite_sheet`, `rig_animation`, and others are listed with `available: false` and show as "Coming Soon".

## 6. State Management

- **uiStore**: theme, nav collapsed, active layout preset, open modals.
- **projectStore**: the active project and the project list cache.
- **selectionStore**: per project, the set of asset IDs ticked for generation (the Reference Board checkboxes). The Generation panel reads from it.
- **generationStore**: active jobs, chat thread, job status updates.

Panels never talk to each other directly. They share state through these stores, which keeps panels movable and independent.

## 7. Persistence Strategy

Data access goes through **repository interfaces** (`ProjectRepository`, `AssetRepository`, `LayoutPresetRepository`, `SettingsRepository`).
- Phases 2–5: localStorage/IndexedDB implementations (fast iteration, no backend needed).
- Phase 7: API-backed implementations (Prisma/Postgres), swapped in without UI changes.

## 8. Asset Generation Pipeline

1. **Select:** the user ticks text and image/video items on the Reference Board, which updates `selectionStore`.
2. **Configure:** in the Generation panel, the user picks a category (dropdown), the output kind, a **model** (from the fal.ai catalog in `config/providers_config.ts`, filtered by output kind), and an optional chat message.
3. **Submit:** the client sends `POST /api/generate` with `{ projectId, categoryId, outputKind, modelId, inputAssetIds, chatMessage }`.
4. **Build prompt:** `PromptBuilder` (a pure function) loads the inputs and the category's `aiDescription` and applies templates from `config/generation_config.ts`. It returns a provider-neutral `GenerationRequest` (text prompt + reference media list).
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

## 9. API Surface (planned)

| Route | Methods | Purpose |
|---|---|---|
| `/api/projects` | GET, POST | List/create projects |
| `/api/projects/:id` | GET, PATCH, DELETE | Read/update/delete a project (incl. project settings) |
| `/api/assets` | GET, POST | List (by project/filters)/create assets |
| `/api/assets/:id` | GET, PATCH, DELETE | Asset CRUD |
| `/api/uploads` | POST | Get a signed upload URL / upload a file |
| `/api/generate` | POST | Create a generation job |
| `/api/jobs/:id` | GET (+SSE) | Job status |
| `/api/presets` | GET, POST, PATCH, DELETE | Layout presets |
| `/api/settings` | GET, PATCH | App settings |

## 10. Security

- Provider API keys are kept server-side only (`.env`). They are never sent to the client.
- Uploads are checked for type and size (limits in config).
- Generation endpoints are rate-limited and cost-capped.
- Zod validation on all API input.

## 11. Environment Variables (planned; mirror in `.env.example`)

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Neon Postgres connection string (Phase 7) |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` | Cloudflare R2 storage (Phase 7) |
| `FAL_KEY` | fal.ai API key (Phase 6) |

## 12. Change Log

- 2026-11-28: Initial planned architecture written (no code yet).
- 2026-11-28: Lead decisions recorded: fal.ai, single-user, Vercel + Neon + R2, dockview, video loops in V1 with other animation types marked Coming Soon, and the Character/Item/Object/Setting categories.

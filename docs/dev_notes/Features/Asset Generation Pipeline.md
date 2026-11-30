# Feature: Asset Generation Pipeline

**Status:** In progress (V1, Plan 1 Phases 5, 6, 6b). **Phase 6 built 2026-11-30:** steps 3–5 below work for game assets. The Generation panel has a thread of results and a form (category, output type, model, shape or length, seamless loop, instructions, prompt preview); jobs run on fal.ai and are checked by the Workspace; results can be saved with lineage, used as references, regenerated, or discarded; assets have pinned references and a Regenerate action (Inspector). Project Settings → Generation picks a model per output type. **Live generation needs a funded fal.ai account:** on 2026-11-30 fal refused jobs with "Exhausted balance", so the flow was checked up to fal's queue live and end to end with fal mocked. Promotional mode is Phase 6b. **Phase 5 built 2026-11-29:** assets (notes, images, videos) with categories, tags, purpose, source, and lineage; uploads through a `StorageService`; the Reference Board with selection checkboxes; the Asset Library, Preview, Inspector, and Category Guide panels; and the Generation panel listing the ticked references (steps 1–2 below work). Generation itself (steps 3–5) is Phase 6. Groundwork from Phase 3: the four built-in categories and their AI descriptions are in `config/asset_categories_config.ts`, and each project can already override those descriptions, add custom categories, and pick a default category (Project Settings → Categories / Generation). `resolveCategories()` in `src/features/projects/categories.ts` returns what the Prompt Builder should use. Groundwork from Phase 4: output types (`config/generation_config.ts`), the fal.ai model catalog and default models (`config/providers_config.ts`; endpoint ids to confirm against the live API in Phase 6), Settings → AI providers (key status via `GET /api/providers/status`, default model per output type), and `resolveModel()` in `src/lib/models.ts` (project override → app setting → config default).
**Source:** `App Initial Description.md` item 2

## Summary
Generates game assets (images, video loops, and other animation types later) with AI. The prompt is built from the text and reference media the user ticks, plus an automatic description of the asset category. This keeps assets consistent, which matters most for characters.

## Behavior
1. The user adds text paragraphs, images, and videos to the **Reference Board** and tags them.
2. The user ticks the items to use (e.g., 3 of 10 paragraphs and 3 of 10 images).
3. In the **Generation** panel, the user picks a **category** (Character / Item / Object / Setting / custom), an **output type** (Image, Video loop; others marked Coming Soon), and a **model** (from fal.ai). An optional chat message adds instructions.
4. The user clicks **Generate**. The server builds the prompt from the selections, the category's AI description, and the project context, then runs it on fal.ai.
5. The result appears in the chat thread with actions: Save to library, Use as reference, Regenerate, Discard. Saved assets record their **lineage**, meaning the inputs that produced them.

## Categories (built-in)
- **Character**: the player, NPCs, and enemies.
- **Item**: assets a player may collect, hold, and wear.
- **Object**: assets that exist in the game world.
- **Setting**: areas or whole game worlds. Settings guide the creation of other assets and are sometimes used as backdrops.

## Promotional Materials
✅ Built in Phase 6b (2026-11-30). The pipeline also makes promotional materials (image ads, commercials, social posts, store art, key art, and ad copy written by Claude) using the **Game asset / Promotional** switch in the Generation panel, plus the Ad Composer in Preview. See `Features/Promotional Materials.md`.

## How references are used (Phase 6)
- **Notes** go into the prompt as text, in the order they were ticked. If the prompt is too long for the model, notes are shortened first.
- **Images** are attached in tick order. Each model takes a number of images (e.g. FLUX Kontext up to 4, Nano Banana Pro up to 8, Seedream up to 10). Extra images aren't sent, and the panel says so. With no image ticked, the model works from text alone.
- **Video loops** start from the first ticked image. With Seamless loop on (the default), the clip ends on that same frame.
- **Videos** on the board are described in the prompt by name and description; no model takes video input yet.
- **Model choice:** the panel's pick → Project Settings → Generation → Settings → AI providers → the recommended default (Nano Banana Pro for images, Kling 2.5 Turbo Pro for video loops).
- **Providers:** **fal.ai** (paid per generation; many image models and the video loop models) and **Cloudflare Workers AI** (free daily allowance of 10,000 neurons; images only, with FLUX.2 [klein] 4B, FLUX.2 [dev], and FLUX.1 [schnell]). The model pickers group models by provider, so choosing a model chooses its provider. Either provider can be set up alone; the panel says which keys are missing for the selected model. To test for free, set a Cloudflare model as the default image model in Settings → AI providers. Cloudflare's FLUX.2 models take up to 4 references, which are shrunk to 512 px before sending.

## Consistency Aids
- ✅ **Pinned references** (Inspector → Consistency → "Pin the ticked items"): ticked automatically whenever the asset is regenerated.
- ✅ **Regenerate** (Inspector, or a result in the thread): ticks the asset's inputs and pins, picks its category, output type, and model, and makes a new version that keeps the original's description, tags, and pins.
- ✅ Category descriptions and the asset's own description are added to every prompt (the description of the asset being regenerated, and of each attached image).

## Implementation Notes
- `buildPrompt` (`src/lib/generation/promptBuilder.ts`) is a pure, unit-tested function. Templates live in `PROMPT_TEMPLATE` in `config/generation_config.ts`. The panel's "Show prompt" uses the same function, so the preview matches what is sent.
- The fal.ai adapter (`src/lib/server/generation/falProvider.ts`, using `@fal-ai/client`) sits behind the `GenerationProvider` interface. The model catalog lives in `config/providers_config.ts`, and `FAL_KEY` goes in `.env`.
- Jobs: `POST /api/generate` queues one; the Workspace polls `GET /api/generate/<jobId>`; the finished file is copied into the app's storage (fal links expire). The thread is kept in the browser (`gcs-generations`) until Phase 9.
- **Cost:** fal's queue API doesn't return a cost per job, so none is recorded yet. Costs & Revenue (after V1) will need fal's billing API or per-model prices.

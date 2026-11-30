# Feature: Asset Generation Pipeline

**Status:** In progress (V1, Plan 1 Phases 5, 6, 6b). **Phase 5 built 2026-11-29:** assets (notes, images, videos) with categories, tags, purpose, source, and lineage; uploads through a `StorageService`; the Reference Board with selection checkboxes; the Asset Library, Preview, Inspector, and Category Guide panels; and the Generation panel listing the ticked references (steps 1–2 below work). Generation itself (steps 3–5) is Phase 6. Groundwork from Phase 3: the four built-in categories and their AI descriptions are in `config/asset_categories_config.ts`, and each project can already override those descriptions, add custom categories, and pick a default category (Project Settings → Categories / Generation). `resolveCategories()` in `src/features/projects/categories.ts` returns what the Prompt Builder should use. Groundwork from Phase 4: output types (`config/generation_config.ts`), the fal.ai model catalog and default models (`config/providers_config.ts`; endpoint ids to confirm against the live API in Phase 6), Settings → AI providers (key status via `GET /api/providers/status`, default model per output type), and `resolveModel()` in `src/lib/models.ts` (project override → app setting → config default).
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
The pipeline also makes promotional materials (ads, commercials, store art, ad copy) using a **Promotional** purpose toggle in the Generation panel. See `Features/Promotional Materials.md`.

## Consistency Aids
- Pin canonical reference images to an asset so they are auto-selected whenever it is regenerated.
- Category descriptions and the asset's own description are added to every prompt.

## Implementation Notes
- `PromptBuilder` is a pure, unit-tested function. Templates live in `config/generation_config.ts`.
- The fal.ai adapter sits behind the `GenerationProvider` interface. The model catalog lives in `config/providers_config.ts`, and `FAL_KEY` goes in `.env`.
- Each job records its cost when the provider returns it (groundwork for Costs & Revenue).

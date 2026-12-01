# Feature: Promotional Materials

**Status:** Built 2026-11-30 (V1, Plan 1 Phase 6b), awaiting review. Image promos run on fal.ai or Cloudflare (free). Commercials run on fal.ai (Kling). Ad copy and "Write with Claude" need `ANTHROPIC_API_KEY`.
**Source:** `App Initial Description.md` item 2, "Another core feature of the asset generation pipeline is that it can be used to make promotional materials, such as ads and commercials, which can include text, images, and videos."

## Summary
The Asset Generation Pipeline also makes marketing materials for each game. Because promos use the game's own assets as references, they stay visually consistent with the actual game.

## Behavior
1. In the **Generation** panel, switch the purpose toggle to **Promotional**.
2. Pick a **Promo Type**. Each has an AI-facing description, so the user doesn't have to explain what an ad is:
   - **Image Ad**: a static ad (social feed, banner, display)
   - **Commercial / Trailer**: a short video ad
   - **Social Post**: an image or short video plus caption
   - **Store Listing Art**: App Store / Google Play screenshots, feature graphic, promo banner
   - **Key Art / Poster**: the game's hero image
   - **App icon** and **Splash screen** (added in Phase 8): square images chosen in Project Settings → Export
   - **Ad Copy**: text only (headlines, taglines, captions, store description, commercial script)
3. Pick a **Format**: 1:1, 4:5, 9:16, 16:9, or a store size. Mobile First projects default to vertical formats.
4. Tick references on the **Reference Board**. These are usually the game's Characters and Settings, plus any text such as a pitch or feature list.
5. Pick a model and click **Generate**. Results are saved as **Promotional** assets with lineage.
6. **Ad Composer** (in the Preview panel): put generated or typed headline, tagline, and call-to-action text over a promo image using layout templates, then export PNG/JPG.

## V1 Scope vs. Later
| In V1 | Coming Soon / after V1 |
|---|---|
| Image ads, social posts, key art, store listing art | Multi-scene trailers (several clips, text cards, transitions, music, voiceover) |
| Single-shot video commercials | Text overlays on video |
| Ad copy (text) | Campaign tracking linked to Costs & Revenue |
| Ad Composer for text over images | |

## Connections
- **Multi-Platform Games:** Store Listing Art fills the store-readiness checklist.
- **Costs & Revenue (after V1):** ad spend and the user acquisition each promo brings in.
- Layout preset **Promote**: Reference Board, Generation (Promotional), Preview + Ad Composer.

## How it works (as built)
- **Mode:** the Generation panel's toolbar switch (Game asset / Promotional) is stored per project. The **Promote** preset opens the panel in Promotional mode once.
- **Form (Promotional):** Promo type, Output (only when a type offers more than one, e.g. Social post: Image or Video clip), Format, Platform, and Model. For video clips the form also has Length; for ad copy it has **Write** (Headlines and taglines, Social caption, Store description, Commercial script). Picking a platform picks its usual format. Promos can be generated from the project alone.
- **Prompts:** the promo type's description, the format and where it's used, the platform, the game, and the ticked references (shown "as they are, in the same art style"). Image prompts ask for **no text in the image**; the Ad Composer adds it.
- **Shapes:** each format sets the shape (1:1, 4:5, 9:16, 16:9). Store sizes (App Store iPhone 6.9″ 1320×2868, Google Play phone 1080×1920, feature graphic 1024×500) are made at the nearest shape and cropped on export. The panel says so.
- **Commercials:** a single shot on Kling. It animates the first ticked image, or with none ticked it works from text in the chosen shape. Never a loop.
- **Ad copy:** written by Claude (Opus 5.5 by default; Sonnet 5.5 and Haiku 5.5 can be picked in Settings). Claude also sees up to 4 ticked images. The result can be copied, saved as a Promotional note, or added to the board.
- **Ad Composer** (Preview → Compose ad, on any image): format, layout, text color, headline, subline, and button. "Write with Claude" fills all three from the image. Export PNG/JPG, or save the ad to the library as a Promotional image made from the source image.
- Saved results are **Promotional** assets with their promo type and lineage. The Inspector can change the promo type, and Regenerate reopens Promotional mode.

## Implementation Notes
- Promo types (with AI descriptions), formats, platforms, CTAs, copy kinds, Claude settings, Ad Composer layouts and colors, and all promo text live in `config/promo_config.ts`.
- Jobs carry `purpose`, `promoTypeId`, `formatId`, `platformId`, `copyKindId`, and (ad copy) `outputText`. Assets carry `purpose: 'promo'` and `promoType`.
- `buildPrompt` handles promo requests; `buildCopyPrompt` builds the ad copy prompt. Both are pure and shared with the panel's "Show prompt".
- Ad copy: `POST /api/copy` → `handleCopy` (`src/lib/server/copy/handlers.ts`) → `TextProvider` (`anthropicProvider.ts`, the official `@anthropic-ai/sdk`). The Composer's text uses structured output (JSON with headline, subline, cta). Opus and Sonnet requests opt into server-side refusal fallbacks (beta).
- Ad Composer: `src/features/promo/`. `adLayout.ts` holds the pure layout (cover crop, wrapping, placement), `drawAd.ts` draws it on a canvas at full export size, and `adComposerStore.ts` holds the fields per project (`gcs-ad-composer`).
- `ANTHROPIC_API_KEY` is in `.env.example`.

# Feature: Promotional Materials

**Status:** Planned (V1, Plan 1 Phase 6b)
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

## Implementation Notes
- Promo types, format presets, Ad Composer templates, and CTA strings live in `config/promo_config.ts`.
- Assets and jobs carry `purpose: 'promo'`, `promoTypeId`, and `formatId`.
- Ad Copy uses the **Claude API** (confirmed). `ANTHROPIC_API_KEY` is added to `.env.example` in Phase 6b.

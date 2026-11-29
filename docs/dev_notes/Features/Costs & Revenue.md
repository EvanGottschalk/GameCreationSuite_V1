# Feature: Costs & Revenue

**Status:** Deferred until V1 is complete. It will get its own numbered plan in `Plans/`.
**Source:** `App Initial Description.md` item 4

## Summary
A new left-nav section with tables and graphs of how much we spend making each game and how much we earn from it, plus tools for projections and estimates.

## Intended Scope
- **Costs:** AI generation spending (per job, model, project, and over time), hosting/storage, store/developer fees, and manual entries.
- **Revenue:** earnings per game (e.g., in-app purchases, sales, ads), tracked over time.
- **Marketing:** ad spend per promo/campaign, and the user acquisition linked to promotional materials made in the suite.
- **Projections:** what-if models driven by user acquisition rates, user activity/retention, in-app purchase rates and amounts, and similar inputs.

## Groundwork Laid in V1
- Every generation job records its provider, model, timestamps, and the **cost** returned by fal.ai.
- The NavRail and routing support adding a section without restructuring.

## Open Questions (to settle in its own plan)
- Revenue data sources (store APIs, payment providers, manual entry).
- Currencies, time ranges, and whether to compare across projects.

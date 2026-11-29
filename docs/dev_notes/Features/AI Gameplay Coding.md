# Feature: AI Gameplay Coding

**Status:** Planned for right after V1. It will get its own numbered plan in `Plans/`.
**Source:** lead decision, 2026-11-28 (answering how gameplay gets built)

## Summary
Users build a game's mechanics, rules, levels, and controls by describing them in a chat. **Claude** (Anthropic API) writes and edits the game's code, which runs live in the Device Preview on both the smartphone and the desktop window.

## Intended Behavior
- A **Code** Workspace panel with a chat thread and a code view (read and edit).
- Claude receives context: game type and template, Platform Focus, mobile and desktop UI profiles, the asset manifest (so code can refer to generated Characters, Items, Objects, and Settings), and the current code.
- Changes rebuild the game, and the Device Preview reloads.
- Version history of code changes, with undo/revert.

## Groundwork Laid in V1
- Each game template keeps **gameplay code in a separate module**, apart from the asset-loading and UI-profile shell.
- Games load assets from the `manifest.json` list, which gives the AI a stable way to refer to them.

## Implementation Notes (to confirm in its plan)
- Calls to the Claude API happen server-side. `ANTHROPIC_API_KEY` is already set up in V1 for promo ad copy (Phase 6b) and is reused here.
- Model IDs live in `config/providers_config.ts`.
- Generated code runs only inside the sandboxed preview iframe.
- Token costs are recorded for the Costs & Revenue section.

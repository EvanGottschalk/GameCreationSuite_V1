# Feature: Full Mobile Native and Web App Functionality

**Status:** In progress (V1, Plan 1 Phases 3, 7, 8). Phase 3 built 2026-11-29: projects store `gameType` (2D; 3D Coming soon) and `platformFocus` (chosen at creation, changeable in Project Settings → Platforms, shown as a card badge). The per-focus defaults are in `config/game_platform_config.ts` (`PLATFORM_FOCUS_DEFAULTS`), ready for the Device Preview (Phase 7) and Export (Phase 8).
**Source:** `App Initial Description.md` item 3

## Summary
Every game made with the suite works fully on desktop and mobile, with a UI tuned for each. Each project is either **Mobile First** (built so it can be installed on iPhone and Android and submitted to the app stores) or **Web First**. Every game can be viewed on an **on-screen smartphone** and in an **on-screen desktop window**.

## Behavior
- **Platform Focus** is chosen when creating a project (required) and can be changed later in Project Settings → Platforms. It sets defaults for preview order, orientation, controls, and export targets.
- **UI profiles:** each game has a **mobile** profile (touch controls, large hit targets, safe areas, orientation lock) and a **desktop** profile (mouse/keyboard, denser HUD). Both can be customized per project.
- **Device Preview panel:**
  - Smartphone view: phone frame, device size presets, rotate, zoom-to-fit, reload.
  - Desktop view: browser-style window, resolution presets, resizable.
  - Side by side or tabbed. Reloads automatically when assets change. Can capture store screenshots.
- **Export** (Project Settings → Export):
  - Web: static bundle + PWA (installable) → .zip
  - iOS / Android: Capacitor project → .zip that opens in Xcode / Android Studio
  - Store-readiness checklist: icons, splash, privacy policy URL, permissions, version numbers, screenshots, and feature graphics (from the Device Preview or generated as Store Listing Art; see `Features/Promotional Materials.md`).
- **After V1:** automated signing, cloud builds, and submission to App Store Connect / Google Play Console.

## Implementation Notes
- Games are HTML5 web builds served at `/play/<projectId>`. They load assets from a generated `manifest.json`.
- `?profile=mobile|desktop` forces a UI profile, which the previews use.
- Device presets, profile defaults, export targets, and checklist items live in `config/game_platform_config.ts`.
- See `App Software Architecture.md` §8b.

## Game Type
- Chosen per project at creation: **2D** (Phaser template, V1) or **3D** (Three.js/Babylon.js, "Coming Soon").
- A template registry maps `gameType` to a template, so new types plug in without changes to the preview or export code.
- Gameplay is authored by AI coding with Claude after V1. See `Features/AI Gameplay Coding.md`.

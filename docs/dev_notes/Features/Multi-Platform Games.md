# Feature: Full Mobile Native and Web App Functionality

**Status:** Built for V1 (Plan 1 Phases 3, 7, 8). **Phase 8 built 2026-11-30:** Project Settings → Export packages an installable PWA (.zip) and a Capacitor 9 project (.zip), with a store-readiness checklist per target and store screenshots captured from the Device Preview. Not yet run on an iOS simulator or Android emulator (needs a Mac or the Android SDK). **Phase 7 built 2026-11-30:** every 2D project has a playable starter game at `/play/<projectId>` built from its own assets, the Device Preview panel (phone + desktop window), mobile and desktop UI profiles (editable in Project Settings → Platforms), and hot reload when assets change. Export and the store checklist (including screenshot capture) are Phase 8. Phase 3 built 2026-11-29: projects store `gameType` (2D; 3D Coming soon) and `platformFocus` (chosen at creation, changeable in Project Settings → Platforms, shown as a card badge). The per-focus defaults are in `config/game_platform_config.ts` (`PLATFORM_FOCUS_DEFAULTS`), ready for the Device Preview (Phase 7) and Export (Phase 8).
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

## The starter game (Phase 7)
- A top-down collect game: the best **Character** is the player, **Items** are collectibles (score goes up and they respawn), **Objects** are obstacles, and the best **Setting** is the background. "Best" means generated before uploaded, then newest. Only game-purpose images with a category are used; anything missing is drawn as a simple shape, so the game always runs. Gameplay itself is written by AI after V1 (`Features/AI Gameplay Coding.md`).
- **Mobile profile:** on-screen joystick (or tap to move), larger controls, HUD kept clear of notches and home bars, orientation lock with a "rotate your device" screen. **Desktop profile:** keyboard (WASD or arrows) or click to move, denser HUD. Defaults follow Platform Focus; each value can be changed per project in Project Settings → Platforms → Game UI profiles.
- **Device Preview** (Playtest layout): Both / Phone / Desktop. Phone sizes are generic iPhone-size and Android-size presets with real safe areas and a drawn notch, plus rotate. Desktop windows come in 1280×720 to 1920×1080 with browser-style chrome. Frames scale to fit (the percentage is shown under each), and there's reload and open-in-new-tab. The default order follows Platform Focus. Choices are remembered per project.
- **Hot reload:** when assets, categories, or profiles change, the Workspace rewrites the manifest, and running games (preview frames and open /play tabs) restart their scene with it. The page doesn't reload.

## Export (Phase 8)
- **Project Settings → Export:** targets, app name, iOS bundle ID, Android application ID, version and build number, app icon and splash screen (any library image; the **App icon** and **Splash screen** promo types make them), background color, and privacy policy URL. The checklist and downloads follow the page as you type.
- **Web build (.zip):** an installable PWA that works offline. Upload the folder to any static host.
- **Native project (.zip):** a Capacitor 9 project. On a computer with Node.js 24, run `npm run setup:android` (or `setup:ios` on a Mac), then `npm run open:android` / `open:ios` and press Run. Setup adds the platform, makes every icon and splash size, and applies the IDs, version, and orientation.
- **Store-readiness checklist:** one card per target, each item Ready / Check / Missing with how to fix it.
- **Store screenshots:** Device Preview → Capture store screenshots saves the phone view at App Store and Google Play sizes. The Google Play feature graphic comes from the Ad Composer.
- Code: `src/lib/export/` (settings, checklist, bundle layout, file templates; all pure), `src/features/export/` (Export tab, browser packaging, screenshot capture), `src/game/runtime/` (standalone game start-up), `scripts/build-game-runtime.mjs`, `config/export_config.ts`.

## Implementation Notes
- Games are HTML5 builds served at `/play/<projectId>`, which load `/play/<projectId>/manifest.json`. The manifest is built in the browser from the asset records (`src/lib/game/manifest.ts`), written with `PUT /api/play/<projectId>/manifest`, and checked on the server (every file must be an image of that project, served from `/api/files`).
- `?profile=mobile|desktop` forces a UI profile and `&safe=top,right,bottom,left` passes the device's safe areas. The previews use both, because an iframe has no real notch.
- Templates sit behind a registry (`src/game/registry.ts`, `GAME_TEMPLATE_FOR_TYPE`). Each template only gets a manifest and a profile, so Phase 8 can bundle it on its own. V1: `phaser2d` (Phaser 4).
- Profile options and defaults are in `config/game_platform_config.ts`; templates, manifest, game tuning, and Device Preview presets are in `config/game_config.ts`.
- See `App Software Architecture.md` §0 "Game build and Device Preview".

## Game Type
- Chosen per project at creation: **2D** (Phaser template, V1) or **3D** (Three.js/Babylon.js, "Coming Soon").
- A template registry maps `gameType` to a template, so new types plug in without changes to the preview or export code.
- Gameplay is authored by AI coding with Claude after V1. See `Features/AI Gameplay Coding.md`.

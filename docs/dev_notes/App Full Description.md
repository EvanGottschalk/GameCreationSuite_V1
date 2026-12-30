# App Full Description

**Last updated:** 2026-11-28
**Maintained by:** agents. This file expands on `App Initial Description.md` (human-owned; agents don't edit it) and adds every product decision made since. Keep it updated as the product changes.

Related docs: `App Software Architecture.md` (how it's built), `App UI Architecture.md` (how screens connect), `Features/` (one file per major feature), `Plans/` (development plans).

---

## 1. What GameCreationSuite Is

GameCreationSuite is a web application for making video games. It brings together three things that are usually scattered across separate tools:

1. A **professional, customizable workspace** that works like Adobe's creative apps: dockable, resizable panels and saved layouts.
2. An **AI asset generation pipeline** that keeps game assets consistent by building prompts from the exact text and reference media the user selects, plus built-in context about what kind of asset is being made. The same pipeline makes **promotional materials** (ads, commercials, store art, ad copy) that match the game.
3. **Multi-platform output**: every game is responsive on desktop and mobile, can be previewed on an on-screen phone and an on-screen desktop window, and mobile-first games can be packaged for the App Store and Google Play.

**Who it's for:** game creators, from solo indie devs to small teams, who want to go from concept to playable, publishable game, with AI doing much of the asset work.

**Look and feel:** clean, sleek, and futuristic, with green and purple accents and full light and dark modes.

## 2. App Sections

The app has a left navigation column with these sections:

| Section | Status | Purpose |
|---|---|---|
| **Workspace** | V1 | The main creative area: customizable panels for the active project |
| **Projects** | V1 | List of game projects with key details. Clicking a project opens it in the Workspace |
| **Settings** | V1 | App-wide settings (not project settings, which live inside each project) |
| **Costs & Revenue** | After V1 | Spending, earnings, and projections per game |

The Workspace also gets a **Code** panel after V1, for AI gameplay coding.

## 3. Features

### 3.1 Customizable UI
- The Workspace is made of panels that can be resized, rearranged, docked as tabs, split, floated, closed, and reopened.
- Layouts can be saved as **presets**. Built-in presets: Generate, Review, Minimal, Playtest, Promote. Users can save, rename, delete, and set a default preset.
- Workspace panels: Reference Board, Generation, Asset Library, Preview, Inspector, Category Guide, Device Preview.
- **Projects** shows each project's name, cover, tags, Platform Focus, asset counts, and last-updated date, along with actions to create, edit, duplicate, archive, and delete.
- **Project settings** are nested inside each project: general info, categories, generation defaults, platforms, and export.
- **App settings**: appearance, workspace presets, AI providers and default models, storage and usage, and about.

Details: `Features/Customizable UI.md`

### 3.2 Asset Generation Pipeline
- Games need many assets. Each is represented by a still image and may also have video or animation.
- Consistency is the hard problem, especially for characters, who must look the same across every image and video. The pipeline solves it by letting the user control exactly which text and reference images are sent to the AI.
- **Selection by checkbox:** the Reference Board holds text paragraphs, images, and videos. The user ticks any subset (e.g., 3 of 10 paragraphs and 3 of 10 images) and clicks **Generate**. Those selected items become the prompt.
- **Chat interface:** users can add instructions, refine, and regenerate in a chat-style thread.
- **Categories with AI context:** every asset is tagged with a category. Picking a category from a dropdown automatically gives the AI that category's description, so users never have to type "we are generating an item." The built-in categories are:
  - **Character**: the player, NPCs, and enemies.
  - **Item**: game assets that a player may collect, hold, and wear.
  - **Object**: game assets that exist in the game world.
  - **Setting**: areas within games or whole game worlds. Settings guide the creation of individual assets, and are sometimes used as backdrops or backgrounds.
  - Projects can add custom categories and override descriptions.
- **Model choice:** generation runs through **fal.ai**, so users can pick from many image and video models. More providers can be added later.
- **Output types:** Image and Video loop are available in V1. Sprite sheets, skeletal/rig animation, and other animation formats appear in the app as **Coming Soon**.
- **Lineage and pinning:** every generated asset records which inputs produced it. Canonical reference images can be pinned to an asset so they are always included when it is regenerated.
- **Promotional materials** (a core part of the pipeline, in V1): switch the Generation panel to **Promotional** to make ads and commercials that can include text, images, and video.
  - **Promo types**, each with an AI-facing description: Image Ad, Commercial / Trailer, Social Post, Store Listing Art, Key Art / Poster, Ad Copy.
  - **Formats:** 1:1, 4:5, 9:16, 16:9, and app store sizes.
  - **On-brand by design:** tick the game's own Characters, Settings, Items, and Objects as references, so promos show what the game really looks like.
  - **Ad Composer:** adds sharp headline, tagline, and call-to-action text over a generated image.
  - V1 commercials are single-shot videos. Multi-scene trailers are marked **Coming Soon**.
  - Store Listing Art feeds the app store export checklist.

Details: `Features/Asset Generation Pipeline.md`, `Features/Promotional Materials.md`

### 3.3 Full Mobile Native and Web App Functionality
- Every game made in the suite is fully functional and responsive on **desktop and mobile**, with separate UI customizations for each (mobile and desktop UI profiles).
- When creating a game, the user picks its **Game Type**: **2D** (Phaser, available in V1) or **3D** (Three.js/Babylon.js, shown as "Coming Soon").
- When creating a game, the user chooses its **Platform Focus**:
  - **Mobile First**: the priority is an app that can be installed on iPhone and Android and submitted to the App Store and Google Play.
  - **Web First**: the priority is the browser. The game can still be installed as a PWA and exported to mobile.
- **Device Preview:** for every game, the user can view the **mobile version on an on-screen smartphone** and the **desktop version in an on-screen desktop window**, side by side or tabbed.
- **Export:** web (static bundle + PWA) and native (Capacitor iOS/Android project), with a store-readiness checklist. Automated store submission comes after V1.

Details: `Features/Multi-Platform Games.md`

### 3.4 AI Gameplay Coding (right after V1)
- Users build a game's mechanics, rules, levels, and controls by describing them in a chat. **Claude** (Anthropic API) writes and edits the game's code.
- The code is shown in a **Code** panel and runs live in the Device Preview (phone and desktop).
- V1 lays the groundwork: each game template keeps its gameplay code in a separate module that can be replaced.

Details: `Features/AI Gameplay Coding.md`

### 3.5 Costs & Revenue (after V1)
- A left-nav section with tables and graphs of what we spend making each game and what we earn from it.
- Projection and estimate tools based on different rates of user acquisition, user activity, in-app purchases, and more.
- Deferred until V1 is complete. V1 already records the cost of each generation job, so spending history will be ready.

Details: `Features/Costs & Revenue.md`

## 4. Key Product Decisions

| Decision | Choice | Date |
|---|---|---|
| AI provider | fal.ai first (many models to choose from); more later | 2026-11-28 |
| Accounts | Single-user V1, no login | 2026-11-28 |
| Hosting | Vercel + Neon (Postgres) + Cloudflare R2 (files) | 2026-11-28 |
| Animation | Video loops in V1; sprite sheets, rig animation, etc. marked Coming Soon | 2026-11-28 |
| Docking panels | dockview | 2026-11-28 |
| Built-in categories | Character, Item, Object, Setting | 2026-11-28 |
| Multi-platform games | In V1 (Platform Focus, Device Preview, web + Capacitor export) | 2026-11-28 |
| Costs & Revenue | Deferred to after V1 | 2026-11-28 |
| Game type / engine | 2D or 3D chosen per project; 2D (Phaser) in V1, 3D Coming Soon | 2026-11-28 |
| Gameplay authoring | AI-generated code + chat with Claude; right after V1 | 2026-11-28 |
| Promotional materials | Part of the pipeline in V1 (ads, single-shot commercials, store art, ad copy, Ad Composer); multi-scene trailers Coming Soon | 2026-11-28 |
| Text provider (promo copy) | Claude API in V1 | 2026-11-28 |

## 5. Open Product Questions

None right now.

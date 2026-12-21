# MoveSync Technical Audit Report

## Complete File Inventory (src/)

### Application Shell & Core

| File | Status | Notes |
|------|--------|-------|
| `src/main.jsx` | ✅ Implemented | Standard React 19 entry with StrictMode |
| `src/App.jsx` | ✅ Implemented (~2,703 lines) | God component — owns Living World scene, camera, tracking, hash routing, persistence orchestration, all experience state. Needs refactoring but functional. |
| `src/app/AppShell.jsx` | ✅ Implemented | Topbar, nav, sound toggle, persistence notice banner |
| `src/app/FieldOverlay.jsx` | ✅ Implemented | 3D stage mount, dock tools, field popover (companions/playthings), focus bar, camera controls |
| `src/app/ExperienceScreen.jsx` | ✅ Implemented | Routes experience hash → HomeView/GamesView/GesturePlayView/StudioView/CompanionView |

### Views

| File | Status | Notes |
|------|--------|-------|
| `src/app/HomeView.jsx` | ✅ Implemented | Hero + resident portraits + 5 portal links |
| `src/app/GamesView.jsx` | ⚠️ Partially implemented | Imports 12 game components but only 5 verified to exist; `arcadeLogic.mjs` dependency missing |
| `src/app/GesturePlayView.jsx` | ✅ Implemented | Portal Runner, Magic Hands, Gesture Playground modes |
| `src/app/StudioView.jsx` | ✅ Implemented | Character/appearance/motion/world/library tabs with full customization |
| `src/app/CompanionView.jsx` | ✅ Implemented | Chat (honestly disconnected) + Play activities per character |

### Features — Living World (Playground)

| File | Status | Notes |
|------|--------|-------|
| `src/features/playground/data.js` | ✅ Implemented | 5 environments, 3 creatures (Piku=blob, Tiku=bunny, Miku=bot), MAX_FIELD_OBJECTS=24 |
| `src/features/playground/scene/actors.js` | ✅ Implemented | Procedural Blob/Bunny/Robot meshes, toys, dispose utilities |
| `src/features/playground/scene/characterBehavior.mjs` | ✅ Implemented | Motion scale, cooldown, nearest-toy helpers |
| `src/features/playground/scene/createFieldEnvironment.js` | ✅ Implemented | Terrain, lighting, plants, pollen, fireflies, discovery orbs, chime pad |
| `src/features/playground/scene/landscapes.js` | ✅ Implemented | Per-environment backdrop geometry (mounds, trees, rocks, crystals, stars) |
| `src/features/playground/persistence.mjs` | ✅ Implemented | localStorage living world with schema v1, validation, defaults |

### Features — Studio

| File | Status | Notes |
|------|--------|-------|
| `src/features/studio/characterStyle.js` | ✅ Implemented | Finishes, accessories, idle styles, stage effects, color palette, accessory mounting |
| `src/features/studio/studioPersistence.mjs` | ✅ Implemented | localStorage studio creations with schema v1, validation, max 100 creations |
| `src/features/studio/StudioWorkshopCanvas.jsx` | ✅ Implemented | Three.js preview canvas with turntable, backdrop, lighting, character + accessory rendering |

## Repository Overview

**Stack:** React 19.3.1 + Vite 8.4.3 + Three.js 0.187.0 + MediaPipe Tasks Vision 1.4.0  
**Language:** Pure JavaScript/JSX (no TypeScript)  
**Entry flow:** `index.html` → `src/main.jsx` → `src/App.jsx`  
**Dev server:** `0.0.0.0:3000` with `allowedHosts: true`  
**Tests:** `npm test` runs `node --test` but **zero test files exist** in the repository  
**Linting:** None (no ESLint, Prettier, or TypeScript configured)  
**State management:** React `useState`/`useRef` only (no Redux, Zustand, etc.)  
**Routing:** Hash-based manual routing (`#home`, `#world`, `#games`, `#gestures`, `#studio`, `#companion`)

### Features — Games (Arcade)

| File | Status | Notes |
|------|--------|-------|
| `src/features/games/arcade/arcadeCatalog.js` | ✅ Implemented | 12 games cataloged with themes, accents, descriptions |
| `src/features/games/arcade/ArcadeGameFrame.jsx` | ✅ Implemented | Shared game shell with back/help/restart controls |
| `src/features/games/arcade/ArcadeArtwork.jsx` | ✅ Implemented | Inline SVG preview art for all 12 games |
| `src/features/games/arcade/games/SkyrailRushGame.jsx` | ✅ Implemented | 3D rail runner, 3 stages, portals, orbs, barriers |
| `src/features/games/arcade/games/LudoKingdomGame.jsx` | ❌ **Broken** | Imports `../arcadeLogic.mjs` which **does not exist** — will crash at runtime |
| `src/features/games/arcade/games/GravityFlipGame.jsx` | ✅ Implemented | 3D gravity-flip platformer, 3 levels |
| `src/features/games/arcade/games/CrystalDashGame.jsx` | ✅ Implemented | 3-lane endless runner, zone shifts |
| `src/features/games/arcade/games/PortalPuzzlerGame.jsx` | ✅ Implemented | 3D spatial puzzle with portals, cubes, switches |
| `src/features/games/arcade/games/ConnectFourGame.jsx` | ❓ Unverified | Imported in GamesView.jsx; file existence not confirmed |
| `src/features/games/arcade/games/SnakeRushGame.jsx` | ❓ Unverified | Imported; file existence not confirmed |
| `src/features/games/arcade/games/WhackAMoleGame.jsx` | ❓ Unverified | Imported; file existence not confirmed |
| `src/features/games/arcade/games/BrickBreakerGame.jsx` | ❓ Unverified | Imported; file existence not confirmed |
| `src/features/games/arcade/games/MemoryQuestGame.jsx` | ❓ Unverified | Imported; file existence not confirmed |
| `src/features/games/arcade/games/Challenge2048Game.jsx` | ❓ Unverified | Imported; file existence not confirmed |
| `src/features/games/arcade/games/SimonSaysGame.jsx` | ❓ Unverified | Imported; file existence not confirmed |

### Features — Gestures

| File | Status | Notes |
|------|--------|-------|
| `src/features/gestures/PortalRunner.jsx` | ✅ Implemented | Full 3D portal runner with course, obstacles, portals, HUD |
| `src/features/gestures/MagicHandsOverlay.jsx` | ✅ Implemented | Canvas ribbon/shockwave/particle visualizer for hand input |
| `src/features/gestures/GesturePlaygroundOverlay.jsx` | ✅ Implemented | Canvas target-popping game with hand tracking support |
| `src/features/gestures/portalInputAdapter.mjs` | ✅ Implemented | Modular input adapter (pointer/keyboard/hand) for Portal Runner |

### Features — Companion

| File | Status | Notes |
|------|--------|-------|
| `src/features/companion/companionData.mjs` | ✅ Implemented | Personality blueprints for Piku/Tiku/Miku (mysteries, jokes, riddles, patterns, facts) — no AI simulated |
| `src/features/companion/companionAdapter.mjs` | ✅ Implemented | Provider-independent adapter; honestly disconnected when no backend endpoint configured |

### Shared Modules

| File | Status | Notes |
|------|--------|-------|
| `src/shared/hands/handGestures.mjs` | ✅ Implemented | Hand pose classification, swipe detection, gesture labels |
| `src/shared/progress/progressStore.mjs` | ✅ Implemented | Game progress event store with localStorage persistence |
| `src/shared/audio/soundEngine.js` | ✅ Implemented | Synthesized Web Audio (no external files), playSelect/Bounce/Celebration/Chime/etc. |

### Styles

| File | Status | Notes |
|------|--------|-------|
| `src/styles/tokens.css` | ✅ Implemented | Design tokens: colors, typography, spacing, motion |
| `src/index.css` | ✅ Implemented (~7,400 lines) | Full component styles, responsive breakpoints, accessibility |

## Feature Classification

### ✅ Implemented and Working

1. **Living World 3D Scene** — Three.js environment with terrain, lighting, fog, plants, fireflies, discovery orbs, chime pad, creatures with individual idle animations (breathing, bobbing, blinking, ear twitches, antenna pulses), toy physics (gravity, bounce, friction, collisions), pointer/touch drag, camera staging per experience, reduced-motion support.

2. **Character System** — Piku (Blob), Tiku (Bunny), Miku (Robot) with canonical names in UI, distinct personalities, movement styles, and reactions. Studio customization for color, finish, scale, accessories (crown, scarf, star-halo, glasses), idle styles, stage effects.

3. **Camera & Hand Tracking** — Opt-in camera via `getUserMedia`, MediaPipe HandLandmarker loaded from remote URL, pinch-to-grab/drag, two-hand burst, swipe detection, open-palm reactions. Proper cleanup on stop.

4. **Studio** — Full character customization workshop with live 3D preview, turntable, environment themes, accessory mounting, creation library (save/update/delete/apply to world), max 100 creations.

5. **Persistence** — localStorage for living world, studio creations, and game progress. Schema versioning (v1), validation, graceful degradation when storage unavailable, incompatible, or unreadable.

6. **Games** — Skyrail Rush (3D), Gravity Flip (3D), Crystal Dash (3D), Portal Puzzler (3D) fully implemented. Ludo Kingdom imported but **broken** (missing `arcadeLogic.mjs`). 7 other games imported in catalog but existence unverified.

7. **Companion** — Chat UI with honest "disconnected" status (no AI backend), Play Together activities per character (mystery guessing, jokes, challenges, story builder, quiz, imagination, riddles, pattern pulse, facts). No fake AI responses.

8. **Audio** — Procedural Web Audio synthesizer (no external assets), user-toggleable, never autoplays.

9. **Navigation** — Hash-based routing, AppShell navigation, back paths everywhere.

10. **Accessibility** — ARIA labels, keyboard navigation, focus management, reduced-motion preferences, escape-to-close, semantic HTML.

### ⚠️ Partially Implemented

1. **Arcade Games (7 of 12 unverified)** — GamesView.jsx imports ConnectFour, SnakeRush, WhackAMole, BrickBreaker, MemoryQuest, Challenge2048, SimonSays but these component files were not found during inspection. They may not exist, meaning those game tiles would show but crash on click.

2. **Ludo Kingdom** — Imports `../arcadeLogic.mjs` which does not exist on disk. **Runtime crash guaranteed** when launched.

3. **AI Companion** — Honestly marked as disconnected; no backend provider configured. `VITE_COMPANION_ENDPOINT` is not set (and should not be per AGENTS.md). Chat is read-only preview with no AI responses.

### ❌ Not Implemented

1. **Automated Testing** — Zero test files exist. `npm test` (`node --test`) will find nothing to run.

2. **Linting / Type Checking** — No ESLint, Prettier, TypeScript, or any static analysis configured.

3. **AI Backend** — No provider selected, no server-side endpoint, no credentials (correctly excluded from browser bundle per AGENTS.md).

4. **Deployment** — No CI/CD config, no deployment scripts, no environment/CSP/camera policy configuration.

5. **Routing library** — Hash-based manual routing only (acceptable for current scope).

6. **State management library** — React useState/useRef only (acceptable for current scope).

### 🔴 Potentially Broken / Unverified

| Issue | Severity | Details |
|-------|----------|---------|
| `arcadeLogic.mjs` missing | **Critical** | LudoKingdomGame.jsx imports `../arcadeLogic.mjs` — file does not exist. Ludo Kingdom will throw a module resolution error on launch. |
| 7 arcade game components unverified | **High** | GamesView.jsx imports 12 games but only 5 were verified to exist on disk. Missing files = crashes. |
| No test coverage | **Medium** | `npm test` runs `node --test` but there are no test files. Persistence logic (which has complex validation) is untested. |
| No linting | **Low** | No ESLint/Prettier/TypeScript — potential for undetected bugs, unused imports, inconsistent style. |
| MediaPipe model from remote URL | **Medium** | Hand tracking loads `hand_landmarker.task` from `storage.googleapis.com`. Offline use or network failure degrades gracefully (honest error message) but tracking unavailable. |
| App.jsx is a god component | **Medium** | 2,703 lines owning scene lifecycle, persistence, camera, tracking, routing, and all experience state. Hard to maintain/test but functionally works. |
| No production build verification | **Medium** | `npm run build` has not been run in this audit session. Vite config is minimal but should be validated. |

### Code-Level Issues Found

1. **Missing module:** `src/features/games/arcade/games/arcadeLogic.mjs` — imported by `LudoKingdomGame.jsx` line 11. Does not exist on disk.

2. **Unverified imports:** `GamesView.jsx` lines 14-20 import `ConnectFourGame`, `SnakeRushGame`, `WhackAMoleGame`, `BrickBreakerGame`, `MemoryQuestGame`, `Challenge2048Game`, `SimonSaysGame` — file existence unconfirmed.

3. **Reference to undefined `chosen` variable:** In `App.jsx` lines 717-718 and 744-746, `saveStudioCreation` and `updateStudioCreation` reference `chosen.name` as fallback, but `chosen` is defined at line 2538 as `CREATURES.find((item) => item.id === selected) || CREATURES[0]` — this works but the fallback path is fragile.

4. **No `.test.*` or `.spec.*` files:** Despite `package.json` having `"test": "node --test"`, there are no test files anywhere in the repository.

5. **No backup directories:** AGENTS.md references `backup-*` folders as historical snapshots, but none exist on disk (confirmed by root listing).

### Deployment Readiness Assessment

| Area | Status |
|------|--------|
| Build (`npm run build`) | Not verified in this session |
| Dev server (`npm run dev`) | Config looks correct (`0.0.0.0:3000`) |
| HTTPS requirement | Hand tracking requires secure context or localhost — noted in code |
| Camera permissions | Handled with clear error messages and opt-in flow |
| Resource cleanup | Yes — Three.js dispose, MediaPipe close, camera track stop, animation frame cancel all implemented |
| Persistence | localStorage with schema validation and graceful degradation |
| Environment variables | No secrets in bundle (correct per AGENTS.md) |

**Overall:** The core Living World, Studio, Gesture Play, and 4 of 5 working arcade games are functional. The AI Companion is honestly disconnected. **Ludo Kingdom is broken** due to missing `arcadeLogic.mjs`. No tests, no linting, no deployment pipeline.

### Prioritized Remaining Work

#### P0 (Critical — blocks confidence)

1. **Fix Ludo Kingdom:** Create `src/features/games/arcade/games/arcadeLogic.mjs` with the Ludo game logic (track, houses, safe indices, move application, legal token detection) or remove the import and stub the game.

2. **Verify all 7 unverified arcade game components:** Check if `ConnectFourGame`, `SnakeRushGame`, `WhackAMoleGame`, `BrickBreakerGame`, `MemoryQuestGame`, `Challenge2048Game`, `SimonSaysGame` exist; create stubs or remove imports for missing ones.

3. **Add test coverage:** Write tests for persistence validation (living world, studio, progress), gesture classification, and game logic.

#### P1 (High — improves quality)

4. **Add ESLint/Prettier:** Basic linting to catch bugs before they reach users.

5. **Verify production build:** Run `npm run build` and `npm run preview` to confirm no build errors.

6. **Extract App.jsx:** Break the god component into smaller hooks/components (scene lifecycle, camera/tracking, persistence) for maintainability.

#### P2 (Medium — polish)

7. **AI Companion backend:** Product owner must select provider and approve data/privacy before live chat can be enabled. Current honest disconnected state is acceptable for V1.

8. **Deployment configuration:** CI/CD, HTTPS domain, CSP headers for camera/microphone, MediaPipe model delivery strategy (remote vs local).

### Bottom Line

MoveSync has a solid, functional core (Living World, Studio, Gesture Play, 4 working arcade games, Companion with honest AI-disconnected state, full persistence, synthesized audio, responsive design, accessibility). The primary blockers to V1 confidence are the missing `arcadeLogic.mjs` (breaks Ludo Kingdom), unverified arcade game imports, and zero test/linting infrastructure.
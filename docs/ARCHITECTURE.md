# MoveSync target architecture (short form)
AGENTS.md and IMPLEMENTATION_PLAN.md override this file. This is target direction only.

## Rules
- Creatures: Piku=blob, Tiku=bunny, Miku=bot. Keep ids and models unchanged.
- Design identity is src/styles/tokens.css (cream/forest, Manrope, Fraunces, IBM Plex Mono). No new palette or fonts.
- Keep hash navigation (#home, #world, #games, #gestures, #studio, #companion). No react-router-dom. No stub or dead-end routes.
- No new dependencies without approval. Tests use node --test.
- Companion: real server-backed AI only after provider, privacy and budget approval; otherwise an honest "unavailable" state. No scripted or fake replies. Keys stay server-side.
- Only one camera owner at a time. Camera tracks, MediaPipe and Three.js resources are cleaned up on every exit path.
- Per-frame data stays out of React state. Reuse geometry and materials. Keep 3D work bounded.
- Persistence is local-first, versioned and validated. Never store camera frames or landmarks.

## Target structure (grow into it only when a task needs it)
- Content as data: creatures, environments, games, achievements in registries (begun in src/features/playground/data.js).
- Games share one runtime shape: start, pause/resume, complete, reset, replay. Objectives react to events. Only validated gameplay events create progress.
- One input path: mouse, touch and hand tracking become the same pointer-style input for world and games. Gestures are always optional.
- Camera mode and World mode share one renderer and scene; switching mode must not rebuild the renderer.
- Persistence boundary in src/shared/persistence (world, settings, game progress, Studio records), versioned with migrations.
- Event vocabulary for progress and achievements, for example creature:petted, object:thrown, puzzle:solved, level:completed.

## Post-V1 ideas (do not build during the sprint)
Engine extraction (Stage, InputHub, ResourceTracker), quality tiers, WebXR, photo mode, voice, cloud sync.

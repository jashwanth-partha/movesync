# MoveSync 5.5-Day V1 Implementation Plan

## Goal and scope

Timebox: **44 focused engineering hours** across five full days and a final
half-day. Work in the priority order below. This is a V1 delivery target, not a
promise to complete every future product enhancement.

V1 essentials and release acceptance criteria are defined in
`PRODUCT_SPEC.md`. Preserve the existing React/Vite/Three.js/MediaPipe stack,
the approved character mapping, current model designs, and stable runtime IDs.
Do not add dependencies, select an AI provider, assume backend/deployment
infrastructure, or claim a V1 release if an essential dependency is blocked.

## External gates to resolve early

- **AI Companion (blocks V1 completion):** Product owner must select the
  provider/model and approve data use, retention, age/privacy policy, and
  operating budget. An approved backend host/API contract and server-side
  credentials must be available before Day 5. Never put provider credentials
  in the browser or a `VITE_*` variable. If these inputs are missing, do not
  fake chat; record the Companion and V1 release gate as blocked.
- **Persistence:** V1 is local-first. Confirm the exact world, game, settings,
  and Studio fields, reset/retention behavior, and whether any data may leave
  the device. Account sync is excluded unless separately approved. Use
  IndexedDB only if the approved creation format needs it.
- **Deployment:** Confirm the target host, HTTPS/domain, deployment owner, and
  required environment/CSP/camera policy by Day 1. Without them, the last
  half-day can verify a production build/preview but cannot claim deployment.
- **Camera/model delivery:** Confirm supported browsers and whether MediaPipe
  runtime/model assets may be remote or must be served locally. Reconcile
  runtime/model versions before Day 4.
- **Game/character design:** Select the second game's smallest viable mechanic
  by Day 3 and approve/adjust the proposed character abilities before Day 2.
  Keep the approved mapping fixed: Piku=Blobby, Tiku=Hop, Miku=Pixel.
- **Audio:** Only use approved original/licensed sound. V1 needs user controls
  for any audio actually shipped; a larger audio library is optional.

If a gate is unresolved, continue independent tasks and mark dependent
deliverables blocked. Do not trade camera cleanup, truthful AI behavior, or
final verification for extra polish.

## Day 1 — Foundation, application shell, navigation, and hub (8 hours)

| ID | Time | Task and dependencies | Expected outcome / acceptance |
| --- | ---: | --- | --- |
| D1.1 | 0.50 h | Confirm V1 boundaries, decision owners, external blockers, and the second-game design approver. No product/vendor choice is inferred. | Decisions and owners are recorded; unresolved dependencies are explicitly gated. |
| D1.2 | 0.75 h | Baseline the current branch/build and trace the active hash-navigation, Living World, and Clockwork Grove flows. Independent of D1.1. | `npm run build` result and verified starting behavior are recorded; `npm test` runs the existing Node tests. |
| D1.3 | 1.50 h | Agree the shell/navigation and feature launch/return contract around the existing `AppShell`/`FieldOverlay`. Depends on D1.2. | Shell preserves current app and scene ownership; no route promises an unwired feature. |
| D1.4 | 3.00 h | Implement the welcoming hub and experience discovery using the existing visual tokens. Depends on D1.3. | User can find the Living World, games, gesture activity, Companion, and Studio; unavailable/blocked experiences are clearly represented and have no dead ends. |
| D1.5 | 1.25 h | Connect the Living World and The Clockwork Grove: The Sleeping Grove to the hub and provide return paths. Depends on D1.3-D1.4. | Existing experiences remain usable; the world is not duplicated or reset by navigation. |
| D1.6 | 1.00 h | Day-one keyboard/responsive smoke check and build. Depends on D1.3-D1.5. | Hub-to-world/game paths, focus, narrow layout, and build are checked; failures are assigned to their owners. |

**Day 1 total: 8 hours.**

## Day 2 — Living World, Piku, Tiku, and Miku (8 hours)

| ID | Time | Task and dependencies | Expected outcome / acceptance |
| --- | ---: | --- | --- |
| D2.1 | 0.50 h | Review actor construction and current interactions; lock the character behavior slice using the approved mapping. Depends on D1.2 and product approval. | Existing meshes/model types and runtime IDs are identified for reuse; no character redesign is introduced. |
| D2.2 | 1.25 h | Apply canonical names to the user-facing character data/UI while keeping stable IDs `blob`, `bunny`, and `bot`. Depends on D2.1. | Piku selects Blob, Tiku selects Bunny, and Miku selects Robot everywhere in the active app; existing designs remain recognizable. |
| D2.3 | 2.00 h | Add small, distinct idle/expression/reaction cues using existing Three.js meshes and animation loops. Depends on D2.1-D2.2. | Each character has a visible distinguishing cue and reduced-motion behavior; no new model assets or general animation framework. |
| D2.4 | 1.75 h | Implement one small, approved character-specific interaction per character using existing world/prop mechanics. Depends on D2.3 and approved behavior choices. | Each interaction is user-triggered, understandable, bounded, and does not award game progress automatically. |
| D2.5 | 1.50 h | Integrate the character behaviors with Living World selection, pointer/touch movement, and shared world commands. Depends on D2.2-D2.4. | Characters remain controllable and coherent with field object limits and existing scene lifecycle. |
| D2.6 | 1.00 h | Verify identity labels, interactions, scene cleanup, reduced motion, and build. Depends on D2.5. | All three actors are checked in the active scene; no geometry/material or animation resource leak is introduced. |

**Day 2 total: 8 hours.**

## Day 3 — Replayable games and shared game systems (8 hours)

| ID | Time | Task and dependencies | Expected outcome / acceptance |
| --- | ---: | --- | --- |
| D3.1 | 0.50 h | Confirm the second game's mechanic and define a minimal shared score/reward event contract. Depends on the Day 1 design approver and D2 character interactions. | Rules and measurable win/score conditions are approved before implementation; rewards derive from gameplay events. |
| D3.2 | 2.00 h | Harden The Clockwork Grove: The Sleeping Grove start, pause/resume, three puzzle checkpoints, finish, reset, and replay. Depends on D3.1. | Complete all three puzzle checkpoints and finish the level; replay/reset works. The future second-game work remains a separate task. |
| D3.3 | 3.00 h | Implement one differentiated, small second game using the existing world, character models, and approved mechanic. Depends on D3.1-D3.2. | It has instructions, start/end/replay, a score based on actual player input, and no placeholder outcome. |
| D3.4 | 1.00 h | Connect both games to a bounded shared progression/achievement event contract. Depends on D3.2-D3.3. | Only validated game events create progress; hub/game views can read the same progress state. Durable saving follows on the final half-day. |
| D3.5 | 1.00 h | Check keyboard/pointer/touch operation, character participation, and full round/replay paths. Depends on D3.2-D3.4. | Both games remain playable without camera permission and do not corrupt the Living World. |
| D3.6 | 0.50 h | Build and triage game integration regressions. Depends on D3.5. | Build passes or blocking failures are recorded with an owner; no unverified game is exposed as complete. |

**Day 3 total: 8 hours.**

## Day 4 — Camera-based gesture experiences and interaction reliability (8 hours)

| ID | Time | Task and dependencies | Expected outcome / acceptance |
| --- | ---: | --- | --- |
| D4.1 | 0.50 h | Confirm camera/model asset hosting and supported-browser decisions. Depends on Day 1 gate owners. | Runtime/model versions and network policy are known; otherwise the camera activity is explicitly gated. |
| D4.2 | 1.50 h | Reconcile the current playground tracker with the archived `TrainingSession` reference under `src/_salvage/`; reuse only landmark and hold-detection maths, without accuracy or coordination scoring. Do not introduce concurrent camera owners. Depends on D4.1 and D1 navigation contract. | One active activity owns camera permission, MediaPipe resources, tracks, and cleanup at a time; model-loading failures are visible. |
| D4.3 | 2.50 h | Integrate one hand activity as playful MoveSync entertainment, using salvage landmark/hold maths only where useful. Depends on D4.2. | Clear instructions, user-initiated permission, challenge feedback, completion/retry/exit work; avoid medical/fitness claims, accuracy/coordination scoring, and fake scores. |
| D4.4 | 1.50 h | Harden permission denial, unavailable device, model/network failure, tracking loss, and exit cleanup. Depends on D4.2-D4.3. | Camera tracks stop on every exit/failure path; other experiences remain usable; actionable status is shown. |
| D4.5 | 1.00 h | Verify pointer/touch fallback and interaction reliability across world and games. Depends on D4.3-D4.4. | Gesture use is optional; no critical game/world action requires camera access. |
| D4.6 | 1.00 h | Run camera grant/deny, tracking-loss, exit, reduced-motion, and build checks. Depends on D4.4-D4.5. | Browser/device results and unresolved model-hosting issues are recorded; build passes or failure has an owner. |

**Day 4 total: 8 hours.**

## Day 5 — AI Companion and Creative Studio (8 hours)

| ID | Time | Task and dependencies | Expected outcome / acceptance |
| --- | ---: | --- | --- |
| D5.1 | 0.50 h | Verify approved provider, backend host/API contract, server-side credential provisioning, privacy policy, and budget. Depends on Day 1 owners. | Endpoint readiness is explicit. If credentials/host/contract are missing, Companion integration is blocked; no client-side key or scripted AI fallback. |
| D5.2 | 2.50 h | Implement or connect the minimal secure backend endpoint using only the approved host/provider contract. Depends on D5.1 and existing approved backend tooling. | Server validates requests, keeps secrets server-side, applies basic rate/timeout/error handling, and returns an honest response. If this exceeds the timebox or requires unapproved infrastructure/dependencies, stop and mark blocked. |
| D5.3 | 1.50 h | Build the Companion conversation UI against the real endpoint. Depends on D5.2. | Playful, character-consistent presentation; loading, send, service error, and close/disable states work. No false AI responses or unapproved world/camera context. |
| D5.4 | 2.50 h | Build a focused Studio flow on the existing character models and color/scale controls. Depends on D2.2 and the agreed creation schema. | User can create/preview and edit a creation; save/reopen/remove wiring is completed with the persistence task on the final half-day. No replacement art. |
| D5.5 | 1.00 h | Integrate and smoke-check Companion and Studio with the hub and existing characters. Depends on D5.3-D5.4. | Navigation, error/empty states, and character identity remain coherent; missing service/assets are called out, not hidden. |

**Day 5 total: 8 hours.**

## Final half-day — Integration, persistence, polish, testing, optimization, deployment (4 hours)

| ID | Time | Task and dependencies | Expected outcome / acceptance |
| --- | ---: | --- | --- |
| F1 | 1.25 h | Implement the agreed versioned, validated local persistence schema for world, settings, game progress, and Studio records. Depends on D2.5, D3.4, D5.4, and the storage decision. | Reload restores V1 data; invalid/old records recover explicitly; reset works. No camera frames/landmarks or unsupported cloud sync are stored. |
| F2 | 0.75 h | Integrate persistence across hub/world/games/Studio and run migration, reload, and reset checks. Depends on F1. | Shared progress/settings do not diverge between experiences; failed saves are reported honestly. |
| F3 | 0.75 h | Responsive/accessibility polish across V1 flows. Depends on D1-D5 integration. | Keyboard/pointer paths, reduced motion, narrow layouts, focus, labels, and camera opt-in/error paths pass the agreed smoke checks. |
| F4 | 0.75 h | Final build, regression, scene/resource cleanup, and low-power performance checks. Depends on F1-F3. | `npm run build` passes; manually verify hub, world reload, all game loops, gesture exit/failure, Companion success/error, and Studio save/reopen/remove where services are available. Record browser/device coverage. |
| F5 | 0.50 h | Production preview/deployment smoke and handoff. Depends on F4 and the approved deployment target. | Verify HTTPS, model/API reachability, and camera policy on the target. Without a confirmed target, verify the local production preview and mark deployment blocked. |

**Final half-day total: 4 hours. Overall total: 44 hours.**

## V1 release gate and scope cuts

V1 is complete only when the essential deliverables and acceptance gates in
`PRODUCT_SPEC.md` pass. The 44-hour plan prioritizes a thin, coherent version
of each core experience; it does not promise every optional enhancement.

If dependencies or rework threaten the schedule, cut in this order:

1. Optional audio content/library, additional environments, and decorative
   polish beyond approved character identity.
2. Advanced character abilities beyond the one approved, small interaction per
   character.
3. Optional training challenges beyond the one polished gesture activity.
4. Studio export/share, Companion memory/context features, and any third game.

Do not cut the approved character mapping/models, the two V1 games, truthful
secure AI behavior, local persistence validation, camera/resource cleanup, or
final acceptance testing. If an essential external dependency is unavailable,
mark that deliverable and V1 release blocked rather than claiming success.

## Parallel ownership

Parallel work is useful only after contracts and decision gates are fixed. One
integration owner must own the build and cross-feature acceptance.

| Workstream | Primary file boundary | Dependency / collision rule |
| --- | --- | --- |
| Hub/app shell | `src/App.jsx`, `src/app/*`, app-shell CSS in `src/index.css` | Establish launch/return contract on Day 1. One owner edits app orchestration. |
| Characters/world | `src/features/playground/data.js`, `src/features/playground/scene/*`, related actor presentation | Preserve IDs/models; get ability direction before behavior work. Avoid simultaneous edits to shared app orchestration. |
| Games | Existing game orchestration plus a bounded game module if justified | Agree score/reward event API before implementation; no concurrent edits to the hub owner’s integration files. |
| Gesture activity | `src/features/training/*` and a dedicated feature stylesheet if needed | Day 4 camera owner; coordinate entry/exit through the app owner; do not change global tokens without agreement. |
| Companion/Studio | New feature-owned files only after backend and API/schema approval | Backend secrets remain server-side; Studio serialization must use the shared persistence contract. |
| Persistence/verification | A small `src/shared/persistence/*` boundary and focused checks | Schema is agreed first; final cross-feature integration is owned by the integrator. |

For one developer, follow the listed dependency order. Do not parallelize work
that shares files or depends on unapproved external decisions.

## Verification commands

Use the VS Code integrated CMD terminal. Run `npm run build`, `npm test`, and
`npm run preview`; `npm test` runs the existing Node persistence tests, not a
browser or full-feature test suite. Verify flows manually in the browser. Do
not install packages.

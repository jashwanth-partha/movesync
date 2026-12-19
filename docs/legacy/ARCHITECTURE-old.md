> Superseded by docs/ARCHITECTURE.md.

# MoveSync Architecture

## 1. Current repository (verified)

### Stack and tooling

| Area | Existing implementation |
| --- | --- |
| UI/runtime | JavaScript, React 19.3.1, React DOM 19.3.1 |
| Development/build | Vite 8.4.3, `@vitejs/plugin-react` 6.3.1 |
| 3D | Three.js 0.187.0 |
| Hand tracking | `@mediapipe/tasks-vision` 1.4.0 |
| Styling | CSS; `src/styles/tokens.css` plus `src/index.css` |
| Storage/audio | No application use of LocalStorage, IndexedDB, or Web Audio API found |
| Test/deploy config | No configured test runner, CI workflow, or hosting configuration found |

These are both the declared and locally installed top-level package versions
observed during inspection. `package-lock.json` is present and lockfile version
3. `npm run build`, `npm run dev`, and `npm run preview` are configured. The
`npm test` script intentionally prints an error and exits nonzero; it is not a
test suite.

### Active entry and feature boundaries

`index.html` loads `src/main.jsx`; the latter mounts `src/App.jsx` and imports
the CSS tokens and global stylesheet. `src/App.jsx` composes `AppShell` and
`FieldOverlay` and currently owns most scene setup, object/game state, webcam
lifecycle, and MediaPipe hand-tracking logic.

- `src/app/AppShell.jsx` supplies the top bar and camera/tracking controls.
- `src/app/FieldOverlay.jsx` supplies the world canvas host and panels for
  companions, playthings, environments, Studio, and Star Catcher.
- `src/features/playground/data.js` defines environment presets, the current
  Blobby/Hop/Pixel cast, and the 24-object cap. The approved product mapping is
  Piku=Blobby, Tiku=Hop, and Miku=Pixel; runtime display labels have not yet
  been changed.
- `src/features/playground/scene/actors.js`,
  `createFieldEnvironment.js`, and `landscapes.js` construct procedural
  Three.js actors, toys, field, and three landscapes.
- `src/features/training/TrainingSession.jsx` is a substantial but standalone
  five-challenge camera training screen. It is not imported by the active app.
- `src/data/challenges.js` lists the five movement challenges.
- `src/utils/metrics.js` calculates training metrics.

The `backup-*` directories contain older app and stylesheet snapshots. They
are not active entry points. The active `public/mediapipe/wasm/` folder
contains the MediaPipe WASM runtime files. There are no dedicated character,
image, model, or audio asset directories in the tracked tree.

### Verified runtime behavior

- The Living Field uses a React effect to create and dispose a Three.js scene,
  renderer, field environment, animation loop, and scene objects.
- The scene initializes with procedural Blob, Bunny, and Robot models
  currently displayed as Blobby, Hop, and Pixel. Per approved product mapping
  these are Piku, Tiku, and Miku respectively; application labels have not yet
  been updated. Objects can be dragged with pointer input; toys bounce and
  collide with each other. Field capacity is 24.
- There are Meadow, Dusk, and Candy environment presets. Color/scale controls
  alter the focused actor or next toy during the current app session.
- Star Catcher is one 60-second timed game; collected stars count when a
  pointer- or hand-dragged object reaches the target.
- The main app requests webcam permission for an optional video background.
  MediaPipe Tasks Vision uses local WASM at `/mediapipe/wasm`, CPU inference,
  one detected hand, and pinch-to-grab behavior. The hand model is fetched from
  Google's model host.
- `TrainingSession` requests the camera itself, detects up to two hands, runs
  five raise/target/hold challenges, calculates metrics, and calls
  `onComplete`. Its WASM URL is JSDelivr pinned to 1.0.1, despite the installed
  package being 1.4.0; its hand model is also remote. Its styles are not in the
  active global stylesheet.
- No app persistence or audio, AI service, achievements, cross-experience
  progression, automated tests, CI, or deployment target is configured.

## 2. Proposed target architecture

Keep the current stack and evolve incrementally. Avoid a broad rewrite during a
44-hour sprint.

```text
src/
  app/                 app shell, navigation, route/experience composition
  features/
    hub/               discovery, resume, real recent activity
    living-world/      React boundary + Three.js scene/controller and actors
    games/             Star Catcher and later independently bounded games
    activities/        hand activities and shared camera/tracking ownership
    companion/         conversation UI and API client (no provider secrets)
    studio/            create/edit/save/reopen user creations
  shared/
    audio/             opt-in Web Audio controls and lifecycle
    persistence/       versioned schemas, migrations, LocalStorage/IndexedDB
    progression/       validated achievements and cross-feature progress
    settings/          user preferences and privacy controls
    ui/                reusable accessible interface elements
```

This is a destination, not a mandate to create every directory immediately.
Extract a boundary when a real owner/lifecycle or shared contract exists. Keep
Three.js objects outside React render state; expose deliberate scene commands
and serializable snapshots to React. Keep UI/persisted state separate from
transient frame-rate state.

### Feature boundaries and shared contracts

- **Hub:** Navigation and summary UI. It reads shared, real progress and
  launches/returns from features; it does not own scene objects.
- **Living World:** Owns renderer, scene resources, actor interaction and
  serializable world snapshot. Actor definitions bind Piku/Blobby, Tiku/Hop,
  and Miku/Pixel to stable runtime IDs and the existing model types, while
  exposing bounded character-specific behavior. It accepts explicit world
  commands from games or UI and releases GPU/camera resources on teardown.
- **Games:** Own game rules, timers, score, pause/replay and reward events.
  Integrate with the world through a narrow interaction contract rather than
  reading its private refs.
- **Hand activities:** Own camera permission for their session and shared
  tracking resources. The current app and standalone training component must
  not compete for one camera without a defined owner.
- **Companion:** Owns chat presentation and a typed request/response boundary
  to the backend. No browser-side provider SDK or secret.
- **Studio:** Owns edit/preview/save operations for approved assets and
  creations. Saved output uses a versioned serializable format.
- **Shared systems:** Settings, progression, audio, and persistence expose
  small contracts; features do not write unrelated local-storage keys ad hoc.

Use the existing React state/hooks for app-level state. Add a reducer/context
only when more than one experience needs a genuinely shared transition. Do not
introduce a state-management dependency without evidence that these patterns
are insufficient.

### State and persistence

- Keep transient animation, hand landmark, pointer-drag, timer, and renderer
  state in refs/feature controllers; never write frame-rate updates to durable
  storage.
- Use a versioned, validated local record for preferences and small progress
  data. Define schema version, defaults, size bounds, corruption behavior, and
  migration before enabling saves.
- Save world snapshots by stable runtime character/object IDs (currently
  `blob`, `bunny`, and `bot`), canonical product identity (Piku, Tiku, or
  Miku), preset IDs, positions, and user-controlled appearance—not raw Three
  objects or inferred movement streams.
- Use IndexedDB only for a demonstrated need such as larger creation payloads.
  Do not add account/cross-device sync without explicit product approval.
- Treat browser storage as user-controlled and clearable. Make reset behavior
  visible; do not claim cloud backup.

### Secure AI integration

The browser should call a same-origin or explicitly approved backend endpoint.
The backend owns provider credentials and handles input/output validation,
rate limits, abuse protection, provider timeouts, and safe error mapping. Do
not expose secrets through source, browser storage, logs, or Vite environment
variables. Minimize retained chat data, disclose the policy, and do not send
camera frames/landmarks or world history unless a separate, informed product
decision approves it. Provider, deployment host, authentication, retention,
and response streaming remain undecided.

### Camera and model assets

Require a secure context (HTTPS or localhost), user-initiated permission, clear
status and error handling, and deterministic track/model cleanup. Avoid
duplicate camera acquisition across the world and activities. Make camera use
optional and preserve pointer/touch alternatives.

The active playground loads WASM from the repository but loads the model from
Google; training currently loads WASM from JSDelivr at a different version.
Choose and test one compatible version/hosting policy before relying on
training in production. If assets remain remote, document the third-party
requests and ensure deployment CSP/network policy permits them.

### Deployment

The current Vite app can produce static assets in `dist/`; the app requires
HTTPS outside localhost for camera features. No hosting provider, CI, domain,
backend, environment setup, or deployment configuration is present. Proposed
shape: static hosting for the Vite build plus a separately deployed
server/serverless API for AI. The API must keep secrets server-side. Confirm
hosting, route fallback, environment management, CSP, camera Permissions
Policy, logging, and rollback before configuring deployment. Do not treat
`dist/` as source or commit generated output without an explicit decision.

## 3. Risks and decisions requiring confirmation

The first-release requirements are defined in `PRODUCT_SPEC.md`; this list
does not reopen their inclusion. Any proposed release-scope cuts require
explicit product approval.

1. **Character behavior:** The canonical mapping is approved: Piku=Blobby,
   Tiku=Hop, Miku=Pixel. Preserve current procedural models and stable runtime
   IDs. Review the proposed character-specific abilities in `PRODUCT_SPEC.md`
   before implementation; dedicated authored media assets are absent, so the
   first pass should use the existing models and procedural animation. The
   mapping and reuse of these current models are not open decisions.
2. **AI service:** Choose provider/model, secure backend/runtime, expected
   operating cost, auth/rate limits, user age/privacy policy, retention, and
   whether chat history or world context may be sent.
3. **Storage:** V1 is local-first per `PRODUCT_SPEC.md`; confirm the exact
   world/game/Studio fields, retention, and reset behavior. Account sync is not
   part of V1 unless separately approved. Use IndexedDB only if creation size
   demonstrates a need.
4. **Camera/training:** Decide first-release activity and browser/device
   support. Reconcile WASM/model versions and network/local-hosting policy.
5. **Audio:** Choose approved sound sources and the minimum V1 audio scope. The
   current repository has no audio assets or playback integration.
6. **Operations and quality bar:** Choose deployment host, supported browsers,
   minimum device/performance target, and release owner. Until a test runner is
   approved/configured, the sprint plan uses the existing build plus manual
   browser checks.

## 4. Terminal and verification notes

Developer instructions must target VS Code's integrated CMD terminal. Current
commands are `npm run dev`, `npm run build`, and `npm run preview`. `npm test`
is not a usable test command yet. No package installation or source migration
is part of this architecture review.

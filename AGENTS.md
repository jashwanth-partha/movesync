# MoveSync Agent Instructions

## Product direction

MoveSync is a premium, interactive entertainment product for making idle
moments enjoyable. Build one connected experience around:

- A welcoming entertainment hub.
- A persistent, explorable 3D Living World.
- Replayable games and meaningful camera-based hand activities.
- Piku, Tiku, and Miku as the recognizable, important character cast.
- A playful, conversational AI Companion.
- A Creative Studio and shared audio, animation, progression, achievements,
  settings, and persistence.

The full product vision is not evidence that a feature already exists. Before
changing or describing behavior, verify it in the active implementation.
Clearly label proposals and incomplete work; never present plans, mock data, or
static screens as working functionality.

The current delivery target is a 5.5-day sprint (approximately 44 focused
hours). Follow the priority order and scope gates in `IMPLEMENTATION_PLAN.md`;
do not imply that the complete product vision fits this sprint.

## Character preservation

- Preserve Piku, Tiku, and Miku's approved names, visual identity, appeal, and
  any supplied models, animation, artwork, and behavior.
- The approved mapping is Piku = the existing Blobby (Blob) character, Tiku =
  the existing Hop (Bunny) character, and Miku = the existing Pixel (Robot)
  character. Preserve their current model designs and recognizable identities
  when using their canonical names.
- A redesign must develop their established identities, not replace them with
  unrelated characters, generic primitives, or alternative mappings.
- The current source still displays the legacy names Blobby, Hop, and Pixel;
  that is implementation state, not a reason to contradict the approved
  product mapping. Keep stable runtime IDs and model types unless a migration
  is explicitly required.
- Develop each character through distinct personality, expression, idle motion,
  reactions, and interactions. Favor small, reusable behaviors using the
  existing models and scene systems; do not make this sprint depend on
  new models or complex animation assets.
- Reuse and preserve existing actor, movement, and interaction code while
  building out their approved identities.

## Repository and stack

- Retain the existing JavaScript, React 19, Vite 8, Three.js, MediaPipe Tasks
  Vision, CSS, Web Audio API (if/when used), and browser storage foundation.
  Do not migrate frameworks or add dependencies without a concrete requirement
  and approval.
- The active entry is `index.html` -> `src/main.jsx` -> `src/App.jsx`.
  `src/App.jsx` currently owns much of the Living World, camera, tracking, and
  Star Catcher orchestration. Read its current implementation before extracting
  or moving responsibilities.
- Treat `backup-*` folders as historical snapshots, not active application
  code. Do not restore or edit them as a shortcut.
- Keep shared experience state and feature-specific behavior clearly bounded.
  Use the existing patterns until a refactor has a defined reason, migration
  boundary, and tests.
- Keep application source free of credentials. Any AI provider key or other
  secret belongs only in a server-side environment, never in the browser bundle
  or a `VITE_*` variable.

## Implementation standards

- Make small, purposeful changes that satisfy an agreed requirement. Do not
  build disconnected demos, decorative controls, nonfunctional navigation,
  dead-end screens, or success-shaped mock behavior.
- No placeholder art, generic character replacements, fake AI responses
  presented as AI, or hard-coded outcomes presented as real progression.
  If a dependency or service is unavailable, state that clearly and provide a
  usable, honest failure or opt-out path.
- Follow the existing visual tokens and interaction language in
  `src/styles/tokens.css` and `src/index.css`. Keep the experience responsive,
  keyboard operable, semantically labeled, and compatible with reduced-motion
  preferences.
- Request camera access only for an explained, user-initiated activity. Handle
  permission denial, unavailable devices, model/network failure, and exit
  cleanly. Stop camera tracks and dispose of MediaPipe and Three.js resources
  when the owning experience ends.
- Keep 3D frame work bounded, reuse geometry/materials where appropriate, and
  respect the existing low-power rendering approach. Verify object and resource
  cleanup when changing scene ownership.
- Persist only data needed for the experience. Version stored data and handle
  invalid or older records explicitly; do not persist camera frames or
  biometric/landmark streams.
- Surface actionable errors. Do not silently swallow failures, claim that
  persistence succeeded when it did not, or hide incomplete integrations.

## Verification

- Inspect relevant source and existing product decisions before editing.
- Add focused tests for new or changed behavior where the repository's test
  setup supports them. The current `npm test` script is an intentional
  placeholder that exits with an error; do not report it as a working test
  suite or replace it with a success-shaped no-op.
- At minimum, use `npm run build` for application changes and manually verify
  affected flows in a browser when available. Record what was and was not
  verified.
- Do not install, upgrade, or downgrade packages without approval and a
  documented requirement.

## Developer terminal

The developer uses Visual Studio Code's integrated **Command Prompt (CMD)**.
All terminal instructions and scripts must use CMD-compatible syntax. Do not
provide PowerShell commands, PowerShell scripts, or shell-specific syntax that
CMD cannot run. Useful existing commands:

```cmd
git status --short --branch
npm run dev
npm run build
npm run preview
```

Do not recommend `npm test` until a real test runner has been configured.

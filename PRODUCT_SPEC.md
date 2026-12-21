# MoveSync Product Specification

## 1. Product vision

MoveSync is a premium, interactive entertainment website that makes boring
moments exciting and enjoyable. It should invite curiosity, exploration,
creativity, discovery, and replay—not feel like a collection of unrelated
demos.

The product joins a central hub, a persistent interactive 3D Living World,
replayable games, camera-based hand activities, an animated AI Companion, and a
Creative Studio through shared characters, audio, animation, progression,
achievements, settings, and persistence.

## 2. Product principles

- **One coherent world:** Characters, games, activities, and creations feel
  like parts of MoveSync and recognize shared user progress.
- **Playful depth:** Experiences are easy to start, rewarding to explore, and
  worth revisiting. Surface meaningful surprises rather than arbitrary
  repetition.
- **Character-led:** Piku, Tiku, and Miku retain their approved identities and
  are participants in the product, not replaceable decoration.
- **Honest interaction:** Controls work, game rules and outcomes are clear, and
  AI or camera functionality is never simulated as if it were real.
- **Private and accessible by default:** Camera use is opt-in and explainable;
  keyboard, pointer/touch, reduced-motion, and clear permission/error paths are
  first-class.

## 3. Experience requirements

### 3.1 Entertainment hub

- Introduce MoveSync and make the Living World, games, gesture activities,
  Companion, and Studio discoverable from one navigable home.
- Show relevant recent activity, available experiences, and earned progress
  only when those data are real and available.
- Provide clear return paths, loading/error/empty states, and a way to continue
  or reset an experience.

### 3.2 Persistent interactive 3D Living World

- Provide a continuously explorable, responsive 3D environment with meaningful
  ambience and responsive interactions.
- Retain the world across visits: selected environment, character presence and
  placement, and user-created world objects should be recoverable.
- Support pointer/touch interaction without camera permission. Camera mode is
  optional and must not be required to use the world.
- Make characters react to being approached, moved, played with, and to each
  other. Keep scene changes and interactions performant on ordinary devices.
- Treat environment choices as distinct atmospheres, not merely labels.

### 3.3 Piku, Tiku, and Miku

Piku, Tiku, and Miku are core MoveSync characters. The product must preserve
their established visual identity, names, appeal, and any approved source
assets and useful existing behavior. Each should have:

- A recognizable silhouette, palette, facial expression language, and
  personality distinct from the other two.
- Expressive facial/idle animation, individual movement and reactions, and
  playful interactions with users and one another.
- Character-specific abilities or interactions that are understandable and
  useful in the Living World and selected games/activities.
- Meaningful continuity: appearance, relationships, and progress must not be
  casually reset or changed by an unrelated feature.

**Repository audit / approved mapping:** The active source uses Piku, Tiku, and
Miku with runtime IDs `blob`, `bunny`, and `bot` and the existing Blob, Bunny,
and Robot procedural models. The approved mapping is Piku = Blob, Tiku = Bunny,
and Miku = Robot. The backup directories are no longer present. Preserve the
models' visual designs, cuteness, and recognizable identities. The mapping is
a product decision; it does not mean all requested expressive character work
is already implemented.

#### Personality and interaction direction

Build on the current personality/movement differences rather than replacing
them. These are low-cost design directions to explore, not existing
functionality or final locked abilities:

- **Piku / Blob:** curious and playful; use a soft squash-and-bounce reaction
  that can gently nudge a nearby light plaything.
- **Tiku / Bunny:** bright and energetic; use a short, directed hop to reach or
  activate a nearby world interaction.
- **Miku / Robot:** calm and observant; use an antenna scan/pulse to highlight
  a nearby interactive object or game objective without auto-completing it.

Give each a distinct idle rhythm, expression/reaction cues, and a useful way to
participate in the Living World and selected games. Keep the first pass within
the current Three.js mesh/animation and toy-interaction systems: prefer small
procedural cues and one understandable interaction per character over new
models, a general animation framework, or elaborate asset production. Approve
or adjust the proposed abilities before implementing them.

### 3.4 Games

- Ship a catalog of distinct, replayable games with understandable rules,
  starts, pauses, endings, and replay paths.
- Reuse characters and world objects where appropriate; game progress and
  achievements should connect to shared progression rather than isolated demo
  state.
- Support pointer/touch as the default. Hand control may be an optional
  alternative in games where it is meaningful.
- First-release baseline: The Clockwork Grove: The Sleeping Grove is the
  current initial game; add a differentiated second game after the core
  experience is stable.
  Each game's scores and rewards must be earned from actual play.

### 3.5 Camera-based hand activities

- Offer meaningful, clearly instructed activities with calibration, feedback,
  completion, and safe retry/exit behavior.
- Explain the camera/model use before permission is requested. Keep processing
  in the browser unless a future, explicit product decision says otherwise;
  never upload camera frames or hand landmarks by default.
- Provide a non-camera alternative where practical and keep camera denial or
  tracking failure from blocking the rest of MoveSync.
- Activities should be entertainment, not medical or fitness claims.

### 3.6 Animated AI Companion

- Provide an animated Companion with a playful, witty, kind personality and
  useful conversational chat.
- The Companion may notice world/game context and interact with Piku, Tiku, and
  Miku only when such context is deliberately shared and permitted.
- The client must use a secure server-side integration. No provider secret may
  be shipped to the browser. Explain data use, provide an obvious close/disable
  path, and handle latency, service errors, and unsafe or unavailable output.
- Do not present scripted fallback text as live AI. A scripted character mode
  is acceptable only if explicitly labeled as such and approved as a distinct
  product feature.

### 3.7 Creative Studio

- Let users make meaningful, editable creations using original MoveSync
  characters/assets and a clear set of choices such as colors, scale, props,
  and environment.
- Support preview, edit, save, reopen, and remove. Export/share can be a later
  enhancement.
- Saved creations must remain compatible with the character identity and
  world persistence requirements.

### 3.8 Shared systems

- **Audio:** Optional, user-controllable sound effects/music with mute and
  volume settings. Respect browser audio activation requirements.
- **Animation:** Shared, lightweight animation behaviors with reduced-motion
  support and reliable lifecycle cleanup.
- **Progression/achievements:** Award only verified actions; show earned status
  consistently across hub, games, activities, and world.
- **Settings:** Persist user-selected preferences and make camera/audio/privacy
  controls easy to find.
- **Audio acceptance:** Any shipped sound starts only after user interaction,
  has working mute/volume controls, and respects persisted settings. Do not
  substitute unlicensed or placeholder sound assets.
- **Persistence:** Use versioned, validated local storage for small local
  preferences/progress. Use IndexedDB only when the size or shape of saved
  creations justifies it. Account sync is a separate, confirmed requirement.

## 4. Existing implementation (verified)

The following items exist in the active checkout; they are not the complete
product above:

- A React app with hash navigation for Home, World, Games, Gestures, Studio,
  and Companion, plus a Three.js Living World with five environment presets,
  pointer/touch interaction, up to 24 field objects, and procedural characters
  and playthings.
- Piku/Blob (`blob`), Tiku/Bunny (`bunny`), and Miku/Robot (`bot`) with distinct
  movement, reactions, and the same original character models.
- A 12-game arcade catalog: Skyrail Rush, Ludo Kingdom, Gravity Flip, Crystal
  Dash, Portal Puzzler, Connect Four, Snake Rush, Whack-a-Mole, Brick Breaker,
  Memory Quest, 2048 Challenge, and Simon Says.
- Optional, user-enabled camera background and MediaPipe hand controls in the
  Living World. Gesture Play offers Portal Runner, Magic Hands, and Gesture
  Playground with non-camera interaction paths.
- A Creative Studio that previews existing character models, edits appearance
  and environment settings, and saves, reopens, applies, edits, and removes
  local creations.
- Companion chat for all three characters. `server/index.mjs` provides a
  server-side Groq chat endpoint; live chat requires a configured backend
  endpoint and server-side `GROQ_API_KEY`. The browser does not receive the
  provider key. The Companion does not automatically receive world, camera, or
  game state, and its per-character chat history is not persisted.
- Versioned browser-storage records for Living World state, arcade progress,
  and Studio creations. Responsive CSS, shared design tokens, keyboard focus
  styles, and reduced-motion support are present.

The archive under `src/_salvage/` is not an active app experience. See
`docs/ARCHITECTURE.md` for target architecture direction; it is not a complete
description of current behavior. A working local backend source is not proof
that production hosting, credentials, or deployment have been configured.

## 5. V1 scope and release gates

### Essential V1 deliverables

A cohesive, browser-based MoveSync V1 requires:

1. An accessible entertainment hub that leads into the existing Living World
   and game experiences.
2. A persistent Living World using the approved existing Piku/Blobby,
   Tiku/Hop, and Miku/Pixel models, with distinct expression/movement and
   simple character-specific interactions.
3. At least two complete, replayable games: The Clockwork Grove: The Sleeping
   Grove and one small, product-approved second game, with real scoring and
   shared progression.
4. One polished, optional, playful hand-gesture experience; camera denial must
   not block non-camera play.
5. A working conversational Companion connected to an approved secure backend.
   If its provider, endpoint, credentials, or hosting are unavailable, this V1
   release gate remains incomplete; scripted replies must not masquerade as AI.
6. A focused Creative Studio that can create/preview, edit, save, reopen, and
   remove creations using the approved existing character models.
7. Versioned local persistence for agreed world/settings/game/Studio data,
   clear recovery/reset behavior, accessible responsive interaction, and
   user-controlled audio for any approved sounds shipped.

### Optional enhancements, not V1 gates

- More than two games or more than one gesture activity.
- Complex character abilities, extensive new animation systems, or new
  character models/assets.
- Companion voice, long-term memory, or automatic access to world/game context.
- Studio export, public sharing, community features, and cross-device accounts.
- A large music/sound library or elaborate audio production.
- Advanced analytics, seasonal content, and social/co-op experiences.

The 5.5-day/44-hour sprint is the V1 implementation target, not a claim that the
entire premium product vision is complete. Follow the day-by-day priorities in
`IMPLEMENTATION_PLAN.md`. External services and product decisions remain gates;
do not fill gaps with fake AI, generic character replacements, or disconnected
screens. Any V1 essential blocked at the end means the V1 release is not
complete, even if the build is deployable.

### Acceptance gates for the first release

- **Hub:** A user can reach and leave every V1 experience; unavailable
  services/features are not presented as working.
- **Living World:** The agreed world state survives reload, and users can
  interact without camera permission using supported pointer/touch input.
- **Characters:** Piku/Blobby, Tiku/Hop, and Miku/Pixel retain the existing
  approved models and are named consistently. Each has a distinguishable
  personality, visible facial/expression animation and distinct idle/reaction
  behavior, plus at least one understandable, character-specific interaction
  that works in the Living World or a released game.
- **Games:** At least two V1 games, including The Clockwork Grove: The Sleeping
  Grove, have clear start, pause/end, scoring, and replay behavior; outcomes
  come from player input and character abilities do not award progress
  automatically.
- **Hand activities:** Permission is requested only after an explained user
  action; denial/failure is recoverable, tracks stop on exit, and other
  experiences remain usable.
- **Companion:** Chat reaches only the approved secure backend, ships no client
  secret, and reports service failures honestly rather than faking AI output.
- **Studio:** A user can preview, save, reopen, edit, and remove a creation.
- **Shared quality:** Achievements and cross-experience progress come from
  verified game/activity events, are visible in the hub/relevant experience,
  and persist according to policy. Settings follow the agreed persistence
  policy; any shipped audio has working user controls; core flows work by
  keyboard and pointer/touch, at narrow and desktop widths, and with reduced
  motion. Build and agreed smoke checks pass.

## 6. Future enhancements

After the V1 release gates and product decisions are satisfied, consider
cross-device account sync, community/shareable Studio creations, richer
character relationships and co-op play, additional game/activity packs,
seasonal world changes, voice conversation, carefully consented Companion
memory, and expanded audio/animation/progression. These are not implied to be
implemented or committed for the 44-hour sprint.

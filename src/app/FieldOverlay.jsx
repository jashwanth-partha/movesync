import { useEffect } from "react";

import {
  CREATURES,
  ENVIRONMENTS,
  MAX_FIELD_OBJECTS,
} from "../features/playground/data";
import { MAX_STUDIO_CREATIONS } from "../features/studio/studioPersistence.mjs";

const PANEL_COPY = {
  companions: {
    eyebrow: "THE RESIDENTS",
    title: "Choose a companion",
    description: "Bring someone new into the field, or choose who to focus.",
  },
  playthings: {
    eyebrow: "OBJECTS FOR PLAY",
    title: "Give them something to do",
    description: "Each plaything has a little bounce and a mind of its own.",
  },
  environments: {
    eyebrow: "FIELD NOTES",
    title: "Change the atmosphere",
    description: "Each place has its own light, landscape and quiet details.",
  },
  studio: {
    eyebrow: "THE CREATURE STUDIO",
    title: "Make it yours",
    description: "Shape a companion, choose its world, and keep a creation to revisit.",
  },
  game: {
    eyebrow: "THE CLOCKWORK GROVE / CHAPTER ONE",
    title: "The Sleeping Grove",
    description:
      "Wake the grove by bouncing a gear, ringing a high switch, and redirecting hidden energy with Piku, Tiku, and Miku.",
  },
};

function DockGlyph({ name }) {
  const paths = {
    companions: (
      <>
        <circle cx="9" cy="9" r="3" />
        <circle cx="17" cy="10" r="2.5" />
        <path d="M3.5 20c.4-3.2 2.3-5 5.5-5s5.1 1.8 5.5 5M14 15.5c2.8-.5 5.8 1 6.5 4.5" />
      </>
    ),
    playthings: (
      <>
        <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" />
        <path d="m4.5 7.8 7.5 4.3 7.5-4.3M12 12.2V21" />
      </>
    ),
    environments: (
      <>
        <path d="M4 19c0-7.5 4.2-12 15-14-1 10.8-5.5 15-13 15" />
        <path d="M6 19 16 9" />
      </>
    ),
    studio: (
      <>
        <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
        <circle cx="15" cy="7" r="2" />
        <circle cx="9" cy="17" r="2" />
      </>
    ),
    game: (
      <>
        <path d="m12 3 2.5 5.7 6.2.5-4.7 4.1 1.4 6.1L12 16.2l-5.4 3.2L8 13.3 3.3 9.2l6.2-.5L12 3Z" />
      </>
    ),
  };

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {paths[name]}
    </svg>
  );
}

function FormMark({ type }) {
  return <span className={`form-mark form-mark-${type}`} aria-hidden="true" />;
}

function FieldOverlay({
  previewMode = false,
  mode,
  cameraOn,
  trackingOn,
  status,
  handSeen,
  environment,
  setEnvironment,
  selected,
  setSelected,
  chosen,
  objectCount,
  activePanel,
  setActivePanel,
  message,
  setMessage,
  addCreature,
  addToy,
  studioColor,
  setStudioColor,
  studioScale,
  setStudioScale,
  studioCreations,
  activeStudioCreationId,
  onSaveStudioCreation,
  onUpdateStudioCreation,
  onOpenStudioCreation,
  onRemoveStudioCreation,
  gameStatus,
  gameScore,
  gameSnapshot,
  activeGameId,
  onSelectGame,
  hoopDropStatus,
  hoopDropSnapshot,
  progressSnapshot,
  hasToys,
  startCamera,
  startGame,
  startHoopDrop,
  pauseHoopDrop,
  resetHoopDrop,
  replayHoopDrop,
  useGroveAbility,
  pauseGame,
  resetGame,
  resetLivingWorld,
  cameraVideoRef,
  sceneMountRef,
}) {
  const panel = activePanel ? PANEL_COPY[activePanel] : null;

  useEffect(() => {
    if (!activePanel) return undefined;

    const closeOnEscape = (event) => {
      if (event.key === "Escape") setActivePanel(null);
    };

    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [activePanel, setActivePanel]);

  const focusCreature = (creature) => {
    setSelected(creature.id);
    setMessage(`${creature.name} is in focus.`);
  };
  const abilityLabels = {
    blob: "Bounce the gear",
    bunny: "Hop to the switch",
    bot: gameSnapshot?.scanned ? "Scan again" : "Scan the conduit",
  };
  const selectedAbility = abilityLabels[selected] || "Use character ability";

  return (
    <div
      className={`field-layout ${previewMode ? "world-preview" : ""}`}
      id="playground"
      aria-hidden={previewMode ? "true" : undefined}
      inert={previewMode}
      role={previewMode ? "presentation" : "main"}
    >
      <section
        className={`stage ${mode === "camera" ? "camera-stage" : ""}`}
        aria-label="Interactive playground"
      >
        <video
          ref={cameraVideoRef}
          className="camera-video"
          aria-hidden="true"
          autoPlay
          muted
          playsInline
        />
        <div className="scene-mount" ref={sceneMountRef} />
        <div className="stage-vignette" aria-hidden="true" />

        <div className="world-title">
          <span>THE LIVING FIELD <i>/</i> {ENVIRONMENTS[environment].name.toUpperCase()}</span>
          <h1>{mode === "camera" ? "A world around you" : ENVIRONMENTS[environment].name}</h1>
        </div>

        <div className="stage-readout">
          <span><i aria-hidden="true" />{String(objectCount).padStart(2, "0")} in the field</span>
          <button
            type="button"
            onClick={resetLivingWorld}
            aria-label="Reset Living World"
          >
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M16 7a6.5 6.5 0 1 0 .4 5.3M16 3v4h-4" />
            </svg>
            Reset world
          </button>
        </div>

        {mode === "camera" && !cameraOn && (
          <div className="camera-placeholder">
            <span className="camera-mark camera-mark-large" aria-hidden="true"><i /></span>
            <span className="overlay-eyebrow">YOUR SPACE, REIMAGINED</span>
            <h2>Bring the field to you.</h2>
            <p>Allow camera access to let your companions wander into the room around you.</p>
            <button type="button" className="camera-enable" onClick={startCamera}>
              Enable camera <span aria-hidden="true">↗</span>
            </button>
          </div>
        )}
      </section>

      <nav className="world-dock" aria-label="Field tools">
        {Object.keys(PANEL_COPY).map((key) => (
          <button
            key={key}
            className={activePanel === key ? "dock-tool active" : "dock-tool"}
            type="button"
            aria-label={PANEL_COPY[key].title}
            aria-expanded={activePanel === key}
            aria-controls={activePanel === key ? "field-popover" : undefined}
            onClick={() => setActivePanel((current) => current === key ? null : key)}
          >
            <DockGlyph name={key} />
            <span>{{
              companions: "Friends",
              playthings: "Play",
              environments: "Worlds",
              studio: "Studio",
              game: "Game",
            }[key]}</span>
          </button>
        ))}
      </nav>

      {panel && (
        <aside
          className="field-popover"
          id="field-popover"
          aria-labelledby="popover-title"
        >
          <header className="popover-heading">
            <div>
              <span className="popover-eyebrow">{panel.eyebrow}</span>
              <h2 id="popover-title">{panel.title}</h2>
            </div>
            <button
              className="popover-close"
              type="button"
              aria-label="Close field tools"
              onClick={() => setActivePanel(null)}
            >
              <span aria-hidden="true">×</span>
            </button>
          </header>
          <p className="popover-description">{panel.description}</p>

          {activePanel === "companions" && (
            <div className="companion-picker">
              {CREATURES.map((creature, index) => (
                <div
                  className={selected === creature.id ? "companion-row selected" : "companion-row"}
                  key={creature.id}
                >
                  <button
                    className="companion-focus"
                    type="button"
                    aria-label={`Focus ${creature.name}`}
                    aria-pressed={selected === creature.id}
                    onClick={() => focusCreature(creature)}
                  >
                    <span className={`resident-portrait portrait-${creature.id}`} aria-hidden="true">
                      <span>{String(index + 1).padStart(2, "0")}</span>
                      <i />
                    </span>
                    <span className="companion-copy">
                      <strong>{creature.name}</strong>
                      <small>{creature.description}</small>
                    </span>
                    <span className="focus-status">{selected === creature.id ? "In focus" : "Focus"}</span>
                  </button>
                  <button
                    className="row-add"
                    type="button"
                    aria-label={`Add ${creature.name} to the field`}
                    onClick={() => addCreature(creature.id)}
                  >
                    +
                  </button>
                </div>
              ))}
              <p className="field-capacity">{objectCount} / {MAX_FIELD_OBJECTS} field places used</p>
            </div>
          )}

          {activePanel === "playthings" && (
            <div className="object-picker">
              {[
                { type: "sphere", title: "Soft sphere", detail: "Bounces and rolls" },
                { type: "box", title: "Wooden block", detail: "A sturdy little cube" },
                { type: "ring", title: "Orbit ring", detail: "Made for a good nudge" },
              ].map((item) => (
                <button
                  className="object-option"
                  type="button"
                  key={item.type}
                  onClick={() => addToy(item.type)}
                >
                  <FormMark type={item.type} />
                  <span><strong>{item.title}</strong><small>{item.detail}</small></span>
                  <i aria-hidden="true">+</i>
                </button>
              ))}
              <label className="scale-control">
                <span className="scale-heading">
                  <span>Next plaything scale</span>
                  <strong>{studioScale.toFixed(2)}×</strong>
                </span>
                <input
                  type="range"
                  min="0.65"
                  max="1.6"
                  step="0.05"
                  value={studioScale}
                  onChange={(event) => setStudioScale(Number(event.target.value))}
                  aria-label="Next plaything scale"
                />
              </label>
            </div>
          )}

          {activePanel === "environments" && (
            <div className="environment-picker" role="group" aria-label="Choose field atmosphere">
              {Object.entries(ENVIRONMENTS).map(([key, preset]) => (
                <button
                  className={environment === key ? "environment-option active" : "environment-option"}
                  key={key}
                  type="button"
                  aria-pressed={environment === key}
                  onClick={() => setEnvironment(key)}
                >
                  <span className={`environment-swatch swatch-${key}`} aria-hidden="true" />
                  <span><strong>{preset.name}</strong><small>{{
                    meadow: "Sun-warmed and green",
                    dusk: "Quiet blue hour",
                    candy: "Soft color and light",
                  }[key]}</small></span>
                  <i aria-hidden="true">{environment === key ? "✓" : ""}</i>
                </button>
              ))}
            </div>
          )}

          {activePanel === "studio" && (
            <div className="studio-controls">
              <div className="studio-focus">
                <span className={`focus-portrait portrait-${chosen.id}`} aria-hidden="true" />
                <span><small>IN FOCUS</small><strong>{chosen.name}</strong></span>
                <span className="focus-type">{chosen.type}</span>
              </div>
              <div className="palette-heading">
                <span>Companion color</span><span>{studioColor.toUpperCase()}</span>
              </div>
              <div className="palette-row">
                {["#91d8bd", "#f0b5c4", "#f2c879", "#91b9e7", "#b6a0e0", "#f3a88e"].map((color) => (
                  <button
                    key={color}
                    type="button"
                    className={studioColor === color ? "palette-swatch active" : "palette-swatch"}
                    style={{ backgroundColor: color }}
                    onClick={() => setStudioColor(color)}
                    aria-label={`Set color ${color}`}
                    aria-pressed={studioColor === color}
                  />
                ))}
                <label className="custom-swatch" title="Choose a custom color">
                  <input
                    type="color"
                    value={studioColor}
                    onChange={(event) => setStudioColor(event.target.value)}
                    aria-label="Choose a custom companion and toy color"
                  />
                  <span aria-hidden="true">+</span>
                </label>
              </div>
              <label className="studio-setting">
                <span>World atmosphere</span>
                <select
                  value={environment}
                  onChange={(event) => setEnvironment(event.target.value)}
                >
                  {Object.entries(ENVIRONMENTS).map(([key, preset]) => (
                    <option value={key} key={key}>{preset.name}</option>
                  ))}
                </select>
              </label>
              <label className="scale-control studio-scale-control">
                <span className="scale-heading">
                  <span>Next plaything scale</span>
                  <strong>{studioScale.toFixed(2)}×</strong>
                </span>
                <input
                  type="range"
                  min="0.65"
                  max="1.6"
                  step="0.05"
                  value={studioScale}
                  onChange={(event) => setStudioScale(Number(event.target.value))}
                  aria-label="Studio plaything scale"
                />
              </label>
              <p className="studio-note">
                Your companion color and plaything settings are saved with this creation.
              </p>
              <div className="studio-save-actions">
                {activeStudioCreationId && (
                  <button
                    className="game-action"
                    type="button"
                    onClick={onUpdateStudioCreation}
                  >
                    Save changes
                  </button>
                )}
                <button
                  className={activeStudioCreationId ? "studio-save-secondary" : "game-action"}
                  type="button"
                  onClick={onSaveStudioCreation}
                  disabled={studioCreations.length >= MAX_STUDIO_CREATIONS}
                >
                  Save as new creation
                </button>
              </div>
              <section className="studio-saved" aria-labelledby="studio-saved-title">
                <h3 id="studio-saved-title">
                  Saved creations ({studioCreations.length}/{MAX_STUDIO_CREATIONS})
                </h3>
                {studioCreations.length === 0 ? (
                  <p className="studio-note">Your saved creations will appear here.</p>
                ) : (
                  <ul className="studio-creation-list">
                    {studioCreations.map((creation) => {
                      const creature = CREATURES.find(
                        (item) => item.id === creation.creatureId,
                      );
                      return (
                        <li className="studio-creation" key={creation.id}>
                          <span
                            className={`focus-portrait portrait-${creature.id}`}
                            style={{ backgroundColor: creation.color }}
                            aria-hidden="true"
                          />
                          <span className="studio-creation-copy">
                            <strong>{creature.name}</strong>
                            <small>
                              {ENVIRONMENTS[creation.environment].name} · {creation.scale.toFixed(2)}×
                            </small>
                          </span>
                          <div className="studio-creation-actions">
                            <button
                              className="studio-creation-open"
                              type="button"
                              onClick={() => onOpenStudioCreation(creation.id)}
                              aria-label={`Open and edit ${creature.name} creation`}
                            >
                              Edit
                            </button>
                            <button
                              className="studio-creation-remove"
                              type="button"
                              onClick={() => onRemoveStudioCreation(creation.id)}
                              aria-label={`Remove ${creature.name} creation`}
                            >
                              Remove
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </div>
          )}

          {activePanel === "game" && (
            <section className="game-controls" aria-label="Living World games">
              <div className="game-switcher" role="group" aria-label="Choose a game">
                <button
                  type="button"
                  className="game-switch"
                  aria-pressed={activeGameId === "clockwork-grove"}
                  onClick={() => onSelectGame("clockwork-grove")}
                >
                  Sleeping Grove
                </button>
                <button
                  type="button"
                  className="game-switch"
                  aria-pressed={activeGameId === "hoop-drop"}
                  onClick={() => onSelectGame("hoop-drop")}
                >
                  Hoop Drop
                </button>
              </div>

              {activeGameId === "hoop-drop" ? (
                <div className="hoop-drop-controls">
                  <div className="game-scoreline hoop-drop-scoreline">
                    <div>
                      <span>Round score</span>
                      <strong>{hoopDropSnapshot.score}</strong>
                    </div>
                    <div>
                      <span>Time</span>
                      <strong>{hoopDropSnapshot.remainingSeconds}s</strong>
                    </div>
                  </div>
                  <p className="game-hint">
                    Drag a plaything into the glowing hoop. Mouse and touch
                    work without a camera; optional hand tracking also works.
                    Only your drop can score.
                  </p>
                  {!hasToys && (
                    <div className="hoop-drop-empty">
                      <p>
                        Add a plaything from your Living World to start scoring.
                      </p>
                      <button
                        className="game-action"
                        type="button"
                        onClick={() => addToy("sphere")}
                      >
                        Add a plaything
                      </button>
                    </div>
                  )}
                  {hoopDropStatus === "idle" && (
                    <button
                      className="game-action"
                      type="button"
                      onClick={startHoopDrop}
                    >
                      Start 45-second round
                    </button>
                  )}
                  {hoopDropStatus === "playing" && (
                    <div className="hoop-drop-actions">
                      <button
                        className="game-action"
                        type="button"
                        onClick={pauseHoopDrop}
                      >
                        Pause round
                      </button>
                      <button
                        className="game-reset"
                        type="button"
                        onClick={resetHoopDrop}
                      >
                        Reset round
                      </button>
                    </div>
                  )}
                  {hoopDropStatus === "paused" && (
                    <div className="hoop-drop-actions">
                      <button
                        className="game-action"
                        type="button"
                        onClick={pauseHoopDrop}
                      >
                        Resume round
                      </button>
                      <button
                        className="game-reset"
                        type="button"
                        onClick={resetHoopDrop}
                      >
                        Reset round
                      </button>
                    </div>
                  )}
                  {hoopDropStatus === "finished" && (
                    <div className="hoop-drop-end">
                      <p role="status">
                        Round complete: {hoopDropSnapshot.score}{" "}
                        {hoopDropSnapshot.score === 1 ? "drop" : "drops"}.
                      </p>
                      <p>
                        Best score:{" "}
                        {progressSnapshot["hoop-drop"]?.bestScore ?? 0}
                      </p>
                      <button
                        className="game-action"
                        type="button"
                        onClick={replayHoopDrop}
                      >
                        Play another round
                      </button>
                    </div>
                  )}
                  {hoopDropStatus !== "finished" && (
                    <p className="game-hint" aria-live="polite">
                      {hoopDropSnapshot.message}
                    </p>
                  )}
                </div>
              ) : (
                <>
                  <div className="game-scoreline grove-scoreline">
                    <div><span>Grove restored</span><strong>{gameScore}<small> / 3</small></strong></div>
                    <div><span>Chapter</span><strong>The Sleeping Grove</strong></div>
                  </div>

                  <ol className="grove-objectives" aria-label="Grove objectives">
                    {gameSnapshot.objectives.map((objective, index) => (
                      <li
                        className={index < gameSnapshot.step ? "complete" : index === gameSnapshot.step ? "current" : ""}
                        key={objective}
                      >
                        <span aria-hidden="true">{index < gameSnapshot.step ? "✓" : String(index + 1).padStart(2, "0")}</span>
                        {objective}
                      </li>
                    ))}
                  </ol>

                  {gameStatus === "idle" || gameStatus === "finished" ? (
                    <button className="game-action" type="button" onClick={startGame}>
                      {gameStatus === "finished" ? "Play The Sleeping Grove again" : "Begin The Sleeping Grove"}
                    </button>
                  ) : (
                    <>
                      <div className="grove-crew" role="group" aria-label="Choose a character">
                        {CREATURES.map((creature) => (
                          <button
                            key={creature.id}
                            type="button"
                            className={selected === creature.id ? "grove-crew-member selected" : "grove-crew-member"}
                            aria-pressed={selected === creature.id}
                            onClick={() => setSelected(creature.id)}
                          >
                            <span className={`focus-portrait portrait-${creature.id}`} aria-hidden="true" />
                            {creature.name}
                          </button>
                        ))}
                      </div>
                      <button
                        className="game-action grove-ability"
                        type="button"
                        onClick={useGroveAbility}
                        disabled={gameStatus !== "playing"}
                      >
                        {selectedAbility}
                        <span>{CREATURES.find((creature) => creature.id === selected)?.name}</span>
                      </button>
                      <p className="game-hint" aria-live="polite">{gameSnapshot.message}</p>
                      <button className="game-reset" type="button" onClick={pauseGame}>
                        {gameStatus === "paused" ? "Resume the game" : "Pause the game"}
                      </button>
                    </>
                  )}
                  {gameStatus === "finished" && (
                    <p className="game-hint grove-completion" role="status">
                      The Groveheart is glowing again. You solved it together!
                    </p>
                  )}
                  {gameStatus !== "idle" && (
                    <button className="game-reset" type="button" onClick={resetGame}>Reset chapter</button>
                  )}
                </>
              )}
            </section>
          )}
        </aside>
      )}

      <div className="field-statusline">
        <span className="status-pill" role="status" aria-live="polite">
          <i className={handSeen ? "status-live" : ""} aria-hidden="true" />
          {status}
        </span>
        <span className="world-message" aria-live="polite">{message}</span>
        <span className="drag-hint">Drag to guide a friend · Pinch to lift</span>
      </div>

      <div className="focus-bar">
        <span className={`focus-portrait portrait-${chosen.id}`} aria-hidden="true" />
        <span className="focus-bar-copy">
          <small>{trackingOn ? "HAND CONTROL ACTIVE" : "IN FOCUS"}</small>
          <strong>{chosen.name}</strong>
        </span>
        <span className="focus-bar-type">{chosen.type}</span>
        <button
          type="button"
          aria-label={`Add another ${chosen.name}`}
          onClick={() => addCreature(selected)}
        >
          +
        </button>
      </div>

      <div className="camera-mode-label" aria-hidden="true">
        {mode === "camera" ? "IN YOUR SPACE" : "WORLD MODE"}
      </div>
    </div>
  );
}

export default FieldOverlay;

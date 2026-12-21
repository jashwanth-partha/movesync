import { useEffect, useState } from "react";

import {
  CREATURES,
  ENVIRONMENTS,
  MAX_FIELD_OBJECTS,
} from "../features/playground/data";
import { GESTURE_LABELS } from "../shared/hands/handGestures.mjs";
import { playSelect } from "../shared/audio/soundEngine";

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
    studio: (
      <>
        <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
        <circle cx="15" cy="7" r="2" />
        <circle cx="9" cy="17" r="2" />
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
  sharedCameraVisible = false,
  mode,
  cameraOn,
  cameraPending,
  cameraFacingMode,
  onSwitchCamera,
  trackingOn,
  trackingLoading,
  onCameraToggle,
  onTrackingToggle,
  status,
  handSeen,
  activeGesture,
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
  startCamera,
  resetLivingWorld,
  cameraVideoRef,
  sceneMountRef,
}) {
  const [zenHidden, setZenHidden] = useState(false);
  const panel = !zenHidden && activePanel ? PANEL_COPY[activePanel] ?? null : null;

  useEffect(() => {
    if (activePanel && !PANEL_COPY[activePanel]) {
      setActivePanel(null);
    }
  }, [activePanel, setActivePanel]);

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
        <div
          className={`camera-pip${cameraOn && sharedCameraVisible ? " is-visible" : ""}`}
          aria-hidden={!cameraOn || !sharedCameraVisible}
        >
          <video
            ref={cameraVideoRef}
            className="camera-pip-video"
            autoPlay
            muted
            playsInline
          />
          {cameraOn && sharedCameraVisible && (
            <div className="camera-pip-meta">
              <span className={handSeen ? "is-live" : ""}>
                {trackingOn
                  ? activeGesture?.gesture && activeGesture.gesture !== "none"
                    ? GESTURE_LABELS[activeGesture.gesture] || "Hand detected"
                    : "Show palm"
                  : "Camera live"}
              </span>
            </div>
          )}
        </div>
        <div className="scene-mount" ref={sceneMountRef} />
        <div className="stage-vignette" aria-hidden="true" />

        <div className="world-title">
          <span>THE LIVING FIELD <i>/</i> {ENVIRONMENTS[environment].name.toUpperCase()}</span>
          <h1>{mode === "camera" ? "A world around you" : ENVIRONMENTS[environment].name}</h1>
        </div>

        <div className="stage-readout">
          <div className="stage-camera-controls" role="group" aria-label="Camera and hand tracking">
            <button
              type="button"
              className={`stage-ctrl-btn${cameraOn ? " is-active" : ""}`}
              aria-pressed={cameraOn}
              disabled={cameraPending}
              onClick={() => {
                playSelect();
                onCameraToggle();
              }}
            >
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <rect x="2.5" y="5.5" width="11" height="9" rx="2" />
                <path d="m13.5 8.5 4-2.2v7.4l-4-2.2z" />
              </svg>
              <span>{cameraPending ? "Opening..." : cameraOn ? "Camera on" : "Camera"}</span>
            </button>
            {cameraOn && (
              <button
                type="button"
                className={`stage-ctrl-btn${cameraFacingMode === "environment" ? " is-rear" : ""}`}
                aria-label="Switch camera"
                disabled={cameraPending}
                onClick={() => {
                  playSelect();
                  onSwitchCamera();
                }}
              >
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <path d="M13 7V5l-5 5 5 5v-2h2a7 7 0 1 0-2-14h-2V3l-5-5-5 5v2h2a7 7 0 1 0 2 14h2z" />
                </svg>
                <span>{cameraFacingMode === "environment" ? "Front camera" : "Rear camera"}</span>
              </button>
            )}
            <button
              type="button"
              className={`stage-ctrl-btn${trackingOn ? " is-gesture" : ""}`}
              aria-pressed={trackingOn}
              disabled={trackingLoading}
              onClick={() => {
                playSelect();
                onTrackingToggle();
              }}
            >
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <path d="M6.5 10.5V5.2a1 1 0 1 1 2 0v4.1M8.5 9.2V4a1 1 0 1 1 2 0v5.2M10.5 9.2V4.8a1 1 0 1 1 2 0v5.4M12.5 10.2V7a1 1 0 1 1 2 0v5.2a4.5 4.5 0 0 1-4.5 4.5H9.2a4.2 4.2 0 0 1-3.3-1.6L3.6 12a1.1 1.1 0 0 1 1.7-1.4l1.2 1.2" />
              </svg>
              <span>
                {trackingLoading
                  ? "Loading..."
                  : trackingOn
                    ? "Hands on"
                    : "Hands"}
              </span>
            </button>
          </div>
          <span className="stage-count">{String(objectCount).padStart(2, "0")} in field</span>
          <button
            type="button"
            className="stage-reset-btn"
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

      <nav
        className={`world-dock${zenHidden ? " is-collapsed" : ""}`}
        aria-label="Field tools"
      >
        {!zenHidden &&
          Object.keys(PANEL_COPY).map((key) => (
            <button
              key={key}
              className={activePanel === key ? "dock-tool active" : "dock-tool"}
              type="button"
              aria-label={PANEL_COPY[key].title}
              aria-expanded={activePanel === key}
              aria-controls={activePanel === key ? "field-popover" : undefined}
              onClick={() => setActivePanel((current) => (current === key ? null : key))}
            >
              <DockGlyph name={key} />
              <span>
                {{
                  companions: "Friends",
                  playthings: "Play",
                }[key]}
              </span>
            </button>
          ))}
        {!zenHidden && (
          <a
            href="#studio"
            className="dock-tool dock-tool--studio"
            aria-label="Open Studio to customize characters and world theme"
            onClick={() => {
              playSelect();
              setActivePanel(null);
            }}
          >
            <DockGlyph name="studio" />
            <span>Studio</span>
          </a>
        )}
        <button
          type="button"
          className="dock-tool dock-tool--zen"
          aria-expanded={!zenHidden}
          aria-label={zenHidden ? "Show world tools" : "Hide world tools for Zen view"}
          onClick={() => {
            playSelect();
            if (!zenHidden) setActivePanel(null);
            setZenHidden((hidden) => !hidden);
          }}
        >
          <span aria-hidden="true">{zenHidden ? "▴" : "▾"}</span>
          <span>{zenHidden ? "Tools" : "Zen"}</span>
        </button>
      </nav>

      {panel && (
        <aside
          className="field-popover field-popover--tray"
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
              <p className="field-capacity">
                Customize character looks, worlds, and drop scale in{" "}
                <a href="#studio" className="field-studio-link">Studio ↗</a>
              </p>
            </div>
          )}
        </aside>
      )}

      <div className="field-statusline">
        <span className="status-pill" role="status" aria-live="polite">
          <i className={handSeen ? "status-live" : ""} aria-hidden="true" />
          {status}
        </span>
        <span className="world-message" aria-live="polite">{message}</span>
        <span className="drag-hint">Drag to guide a friend · Pinch to lift · Point to select · Fist to startle · Open palm to wave · Swipe to launch · Two hands to celebrate</span>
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

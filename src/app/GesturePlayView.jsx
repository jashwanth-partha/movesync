import { useState } from "react";
import PortalRunner from "../features/gestures/PortalRunner";
import MagicHandsOverlay from "../features/gestures/MagicHandsOverlay";
import GesturePlaygroundOverlay from "../features/gestures/GesturePlaygroundOverlay";
import { GESTURE_LABELS } from "../shared/hands/handGestures.mjs";
import { playSelect } from "../shared/audio/soundEngine";

const MODES = [
  { id: "portal", label: "Portal Runner", note: "3D reflex flight" },
  { id: "magic", label: "Magic Hands", note: "Ribbons & bursts" },
  { id: "playground", label: "Gesture Playground", note: "Pop chime rings" },
];

export default function GesturePlayView({
  cameraOn,
  trackingOn,
  trackingLoading,
  activeGesture,
  handStreamRef,
  onToggleCamera,
  onToggleTracking,
}) {
  const [activity, setActivity] = useState("portal");
  const [guideOpen, setGuideOpen] = useState(false);

  const gestureBadge = trackingOn
    ? activeGesture?.gesture && activeGesture.gesture !== "none"
      ? GESTURE_LABELS[activeGesture.gesture] || "Hand detected"
      : "Live hand tracking active"
    : trackingLoading
      ? "Loading hand tracking..."
      : cameraOn
        ? "Camera ready · Hands paused"
        : "Pointer & keyboard ready · Camera ready for VS Code";

  const activeTitle =
    activity === "portal"
      ? "Portal Runner"
      : activity === "magic"
        ? "Magic Hands"
        : "Gesture Playground";

  return (
    <main
      className={`gesture-stage gesture-stage--${activity}`}
      aria-label="Gesture Play live 3D stage"
    >
      {/* Full-viewport interactive activity */}
      {activity === "portal" && (
        <PortalRunner externalInputRef={handStreamRef} />
      )}
      {activity === "magic" && (
        <MagicHandsOverlay handStreamRef={handStreamRef} />
      )}
      {activity === "playground" && (
        <GesturePlaygroundOverlay handStreamRef={handStreamRef} />
      )}

      {/* Minimal top floating identity + honest input status */}
      <header className="gesture-stage-top">
        <div className="gesture-stage-title">
          <p className="gesture-kicker">Gesture Play · 3D Arcade</p>
          <h1>{activeTitle}</h1>
        </div>

        <div className="gesture-stage-pills">
          <span
            className={`gesture-status-chip ${trackingOn ? "is-live" : ""}`}
            role="status"
            aria-live="polite"
          >
            {gestureBadge}
          </span>
          <button
            type="button"
            className="gesture-chip-btn"
            aria-expanded={guideOpen}
            onClick={() => {
              playSelect();
              setGuideOpen((open) => !open);
            }}
          >
            {guideOpen ? "Hide guide" : "Guide"}
          </button>
        </div>
      </header>

      {/* Lightweight collapsible guide */}
      {guideOpen && (
        <aside className="gesture-tips-popover" aria-label="Gesture Play guide">
          <p className="gesture-tips-lead">
            Built with a modular input adapter ready for real MediaPipe hand
            tracking in VS Code. No camera tracking is faked or uploaded.
          </p>
          <ul>
            <li><strong>Portal Runner:</strong> Glide with mouse, touch, or WASD / Arrow Keys through 12 glowing portals, collect orbs, and dodge moving barriers.</li>
            <li><strong>Magic Hands:</strong> Sweep to draw luminous ribbons and burst shockwaves.</li>
            <li><strong>Gesture Playground:</strong> Tap or sweep floating rings to trigger harmonic chimes.</li>
          </ul>
          <p className="gesture-tips-status">
            {cameraOn
              ? "Camera feed active in browser memory only."
              : "Mouse, touch, and keyboard work right now."}
          </p>
        </aside>
      )}

      {/* Sleek floating bottom mode switcher */}
      <footer className="gesture-dock-wrap" aria-label="Gesture Play controls">
        <div className="gesture-dock">
          <nav className="gesture-mode-tabs" aria-label="Gesture activities">
            {MODES.map((mode) => (
              <button
                key={mode.id}
                type="button"
                className={`gesture-mode-btn ${activity === mode.id ? "is-active" : ""}`}
                aria-pressed={activity === mode.id}
                onClick={() => {
                  playSelect();
                  setActivity(mode.id);
                }}
              >
                <span>{mode.label}</span>
                <small>{mode.note}</small>
              </button>
            ))}
          </nav>

          <div className="gesture-dock-actions">
            <button
              type="button"
              className={`gesture-action-btn ${cameraOn ? "is-on" : ""}`}
              onClick={() => {
                playSelect();
                onToggleCamera();
              }}
            >
              {cameraOn ? "Camera Off" : "Camera"}
            </button>
            <button
              type="button"
              className={`gesture-action-btn ${trackingOn ? "is-on" : ""}`}
              disabled={trackingLoading}
              onClick={() => {
                playSelect();
                onToggleTracking();
              }}
            >
              {trackingLoading ? "Loading..." : trackingOn ? "Hands On" : "Hands"}
            </button>
            <a
              className="gesture-action-btn gesture-action-btn--link"
              href="#world"
              onClick={() => playSelect()}
            >
              World ↗
            </a>
          </div>
        </div>
      </footer>
    </main>
  );
}

export default function AppShell({
  children,
  mode,
  cameraOn,
  trackingOn,
}) {
  const status = cameraOn
    ? trackingOn
      ? "Camera · gestures on"
      : "Camera overlay"
    : mode === "camera"
      ? "Camera off"
      : "Virtual world";

  return (
    <div className="app-shell">
      <header className="topbar">
        <a
          className="brand"
          href="#playground"
          aria-label="MoveSync — The Living Field"
        >
          <svg
            className="brand-mark"
            viewBox="0 0 42 42"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M8 29C9 16 17 8 33 8c0 15-8 24-21 25" />
            <path d="M12 30 27 15" />
            <circle cx="31" cy="31" r="3" />
          </svg>
          <span className="brand-copy">
            <strong>MoveSync</strong>
            <span>The Living Field</span>
          </span>
        </a>

        <nav className="top-nav" aria-label="Primary navigation">
          <span className="nav-index">01</span>
          <a href="#playground" aria-current="page">
            Playground
          </a>
          <span className="nav-divider" aria-hidden="true" />
          <span className="nav-context">An open field for play</span>
        </nav>

        <div className="top-status" role="status" aria-live="polite">
          <span
            className={`top-status-dot${cameraOn ? " is-camera" : ""}${trackingOn ? " is-tracking" : ""}`}
            aria-hidden="true"
          />
          <span className="top-status-copy">
            <strong>{status}</strong>
            <small>
              {trackingOn
                ? "HAND CONTROL ACTIVE"
                : cameraOn
                  ? "CAMERA CONNECTED"
                  : mode === "camera"
                    ? "CAMERA IS OFF"
                    : "WORLD MODE"}
            </small>
          </span>
        </div>
      </header>
      {children}
    </div>
  );
}

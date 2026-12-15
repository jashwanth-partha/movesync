export default function AppShell({
  children,
  environmentName,
  mode,
  cameraOn,
  cameraPending,
  trackingOn,
  trackingLoading,
  status,
  onCameraToggle,
  onTrackingToggle,
}) {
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
            <span>THE LIVING FIELD</span>
          </span>
        </a>

        <div className="topbar-context" aria-live="polite">
          <span className="topbar-context-mark" aria-hidden="true" />
          <span>
            <small>YOUR FIELD</small>
            <strong>{environmentName}</strong>
          </span>
        </div>

        <div className="topbar-actions">
          <span className={`top-status ${cameraOn ? "is-camera" : ""} ${trackingOn ? "is-tracking" : ""}`} role="status" aria-live="polite">
            <i aria-hidden="true" />
            <span>{status}</span>
          </span>
          <button
            className={cameraOn ? "top-action active" : "top-action"}
            type="button"
            onClick={onCameraToggle}
            aria-pressed={cameraOn}
            aria-label={
              cameraPending
                ? "Cancel camera request and return to world mode"
                : cameraOn || mode === "camera"
                  ? "Return to world mode"
                  : "Enter camera overlay mode"
            }
          >
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M3 6.5h9.5a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2ZM14.5 9l4-2v8l-4-2" />
            </svg>
            <span>{cameraPending ? "Cancel" : cameraOn ? "Leave room" : "Camera"}</span>
          </button>
          <button
            className={trackingOn ? "top-action gesture-active" : "top-action"}
            type="button"
            onClick={onTrackingToggle}
            disabled={trackingLoading}
            aria-pressed={trackingOn}
            aria-label={
              trackingLoading
                ? "Hand tracking is loading"
                : trackingOn
                  ? "Turn off hand tracking"
                  : "Turn on hand tracking"
            }
          >
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M7.5 10V4.5a1.5 1.5 0 0 1 3 0V9 3.8a1.5 1.5 0 0 1 3 0V9 5.2a1.5 1.5 0 0 1 3 0v7.1c0 3-2.2 5.2-5.2 5.2h-1c-1.6 0-3-.7-4-2l-3.1-3.7a1.5 1.5 0 0 1 2.2-2l2.1 2.1" />
            </svg>
            <span>{trackingLoading ? "Loading" : trackingOn ? "Hands on" : "Hands"}</span>
          </button>
        </div>
      </header>
      {children}
    </div>
  );
}

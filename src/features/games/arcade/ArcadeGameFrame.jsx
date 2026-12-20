import { useEffect, useState } from "react";
import { playSelect } from "../../../shared/audio/soundEngine";

export default function ArcadeGameFrame({
  game,
  progress,
  onBack,
  onRestart,
  scoreLabel = "Best",
  children,
}) {
  const [showHelp, setShowHelp] = useState(false);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        if (showHelp) {
          setShowHelp(false);
        } else {
          onBack();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showHelp, onBack]);

  return (
    <section
      className={`arcade-stage arcade-stage--${game.theme}`}
      aria-label={game.title}
    >
      <div className="arcade-stage-bar">
        <button
          type="button"
          className="arcade-back-btn"
          onClick={() => {
            playSelect();
            onBack();
          }}
        >
          <span aria-hidden="true">←</span>
          Back to Arcade
        </button>

        <div className="arcade-stage-title">
          <span className="arcade-stage-kicker">
            {game.categoryLabel} · Hosted by {game.hostName}
          </span>
          <h1>{game.title}</h1>
        </div>

        <div className="arcade-stage-actions">
          <div className="arcade-stage-best" aria-label={`${scoreLabel} score`}>
            <span>{scoreLabel}</span>
            <strong>{progress?.bestScore ?? 0}</strong>
          </div>
          <button
            type="button"
            className="arcade-ghost-btn"
            aria-expanded={showHelp}
            onClick={() => {
              playSelect();
              setShowHelp((prev) => !prev);
            }}
          >
            {showHelp ? "Hide guide" : "How to play"}
          </button>
          {onRestart ? (
            <button
              type="button"
              className="arcade-ghost-btn"
              onClick={() => {
                playSelect();
                onRestart();
              }}
            >
              Restart
            </button>
          ) : null}
        </div>
      </div>

      {showHelp ? (
        <aside className="arcade-guide-drawer" aria-label="Game instructions">
          <p>{game.description}</p>
          <p className="arcade-guide-controls">
            <strong>Controls:</strong> {game.controls}
          </p>
        </aside>
      ) : null}

      <div className="arcade-stage-body">{children}</div>
    </section>
  );
}

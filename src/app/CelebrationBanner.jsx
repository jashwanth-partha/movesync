export default function CelebrationBanner({
  title,
  summary,
  bestScoreLabel,
  onReplay,
  onClose,
  onSwitchGame,
}) {
  return (
    <div
      className="celebration-banner"
      role="dialog"
      aria-live="polite"
      aria-labelledby="celebration-title"
    >
      <div className="celebration-confetti" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
        <span />
        <span />
      </div>
      <p className="celebration-kicker">Round complete</p>
      <h2 id="celebration-title">{title}</h2>
      <p className="celebration-summary">{summary}</p>
      {bestScoreLabel && (
        <p className="celebration-best">{bestScoreLabel}</p>
      )}
      <div className="celebration-actions">
        <button
          type="button"
          className="universe-btn universe-btn--primary"
          onClick={onReplay}
        >
          Play again
        </button>
        {onSwitchGame && (
          <button
            type="button"
            className="universe-btn universe-btn--ghost-light"
            onClick={onSwitchGame}
          >
            Browse games
          </button>
        )}
        <button
          type="button"
          className="celebration-dismiss"
          onClick={onClose}
        >
          Keep exploring
        </button>
      </div>
    </div>
  );
}

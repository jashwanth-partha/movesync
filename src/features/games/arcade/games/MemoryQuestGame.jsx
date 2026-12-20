import { useCallback, useEffect, useRef, useState } from "react";
import { buildMemoryDeck } from "../arcadeLogic.mjs";
import { progressStore } from "../../../../shared/progress/progressStore.mjs";
import {
  playBounce,
  playCelebration,
  playLantern,
  playSelect,
} from "../../../../shared/audio/soundEngine";

const PRESETS = [
  { id: "easy", label: "3×4", pairs: 6, cols: 4 },
  { id: "medium", label: "4×4", pairs: 8, cols: 4 },
  { id: "hard", label: "4×5", pairs: 10, cols: 5 },
];

function CrestIcon({ symbol }) {
  switch (symbol) {
    case "sun":
      return (
        <svg viewBox="0 0 48 48" className="mem-icon" aria-hidden="true">
          <circle cx="24" cy="24" r="9" fill="#f2c879" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <line key={deg} x1="24" y1="6" x2="24" y2="11" stroke="#f2c879" strokeWidth="3.2" strokeLinecap="round" transform={`rotate(${deg} 24 24)`} />
          ))}
        </svg>
      );
    case "leaf":
      return (
        <svg viewBox="0 0 48 48" className="mem-icon" aria-hidden="true">
          <path d="M12 36 C12 16 26 10 38 10 C38 24 30 36 12 36 Z" fill="#77d6a5" />
          <line x1="14" y1="34" x2="31" y2="17" stroke="#163529" strokeWidth="2.8" strokeLinecap="round" />
        </svg>
      );
    case "star":
      return (
        <svg viewBox="0 0 48 48" className="mem-icon" aria-hidden="true">
          <polygon points="24,6 29,18 42,19 32,27 35,40 24,33 13,40 16,27 6,19 19,18" fill="#d9f27a" />
        </svg>
      );
    case "moon":
      return (
        <svg viewBox="0 0 48 48" className="mem-icon" aria-hidden="true">
          <path d="M31 10 A15 15 0 1 0 38 33 A12 12 0 1 1 31 10 Z" fill="#b6a0e0" />
        </svg>
      );
    case "gem":
      return (
        <svg viewBox="0 0 48 48" className="mem-icon" aria-hidden="true">
          <polygon points="24,7 39,20 24,41 9,20" fill="#7db2eb" />
          <polygon points="24,7 31,20 24,41 17,20" fill="#aed2f6" />
        </svg>
      );
    case "wave":
      return (
        <svg viewBox="0 0 48 48" className="mem-icon" aria-hidden="true">
          <path d="M7 22 Q15 12 24 22 T41 22" fill="none" stroke="#85d2de" strokeWidth="4.5" strokeLinecap="round" />
          <path d="M7 32 Q15 22 24 32 T41 32" fill="none" stroke="#85d2de" strokeWidth="4.5" strokeLinecap="round" opacity="0.7" />
        </svg>
      );
    case "bell":
      return (
        <svg viewBox="0 0 48 48" className="mem-icon" aria-hidden="true">
          <path d="M24 9 C16 9 13 17 13 26 L9 32 L39 32 L35 26 C35 17 32 9 24 9 Z" fill="#f2b587" />
          <circle cx="24" cy="36" r="4" fill="#f2b587" />
        </svg>
      );
    case "bolt":
      return (
        <svg viewBox="0 0 48 48" className="mem-icon" aria-hidden="true">
          <polygon points="27,6 11,27 23,27 20,42 37,20 25,20" fill="#f7dc7a" />
        </svg>
      );
    case "crown":
      return (
        <svg viewBox="0 0 48 48" className="mem-icon" aria-hidden="true">
          <path d="M8 35 L11 16 L24 26 L37 16 L40 35 Z" fill="#f0b5c4" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 48 48" className="mem-icon" aria-hidden="true">
          <polygon points="24,6 37,22 24,42 11,22" fill="#e9917e" />
        </svg>
      );
  }
}

export default function MemoryQuestGame({ restartSignal }) {
  const [preset, setPreset] = useState(PRESETS[1]);
  const [deck, setDeck] = useState(() => buildMemoryDeck(PRESETS[1].pairs));
  const [flippedIds, setFlippedIds] = useState([]);
  const [locked, setLocked] = useState(false);
  const [moves, setMoves] = useState(0);
  const [combo, setCombo] = useState(0);
  const [score, setScore] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  const [won, setWon] = useState(false);
  const timerRef = useRef(null);
  const flipBackRef = useRef(null);

  const clearTimers = useCallback(() => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (flipBackRef.current) {
      window.clearTimeout(flipBackRef.current);
      flipBackRef.current = null;
    }
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  useEffect(() => {
    if (!running || won) return undefined;
    timerRef.current = window.setInterval(() => {
      setSeconds((s) => s + 1);
    }, 1000);
    return () => {
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [running, won]);

  const resetGame = useCallback(
    (nextPreset = preset) => {
      clearTimers();
      setDeck(buildMemoryDeck(nextPreset.pairs));
      setFlippedIds([]);
      setLocked(false);
      setMoves(0);
      setCombo(0);
      setScore(0);
      setSeconds(0);
      setRunning(false);
      setWon(false);
    },
    [clearTimers, preset],
  );

  useEffect(() => {
    if (restartSignal > 0) resetGame(preset);
  }, [restartSignal, preset, resetGame]);

  const handleFlip = (card) => {
    if (locked || won || card.matched || flippedIds.includes(card.id)) return;

    if (!running) {
      setRunning(true);
      progressStore.dispatch({ type: "game:started", gameId: "memory-quest" });
    }

    playSelect();
    const nextFlipped = [...flippedIds, card.id];
    setFlippedIds(nextFlipped);

    if (nextFlipped.length < 2) return;

    setMoves((m) => m + 1);
    const first = deck.find((c) => c.id === nextFlipped[0]);
    const second = card;

    if (first && first.pairId === second.pairId) {
      const nextCombo = combo + 1;
      const gained = 40 + nextCombo * 15;
      const nextScore = score + gained;
      setCombo(nextCombo);
      setScore(nextScore);
      playLantern(nextCombo);

      const nextDeck = deck.map((c) =>
        c.pairId === first.pairId ? { ...c, matched: true } : c,
      );
      setDeck(nextDeck);
      setFlippedIds([]);

      if (nextDeck.every((c) => c.matched)) {
        const finalScore = nextScore + Math.max(0, 120 - seconds);
        setScore(finalScore);
        setWon(true);
        setRunning(false);
        playCelebration();
        progressStore.dispatch({
          type: "game:completed",
          gameId: "memory-quest",
          score: finalScore,
        });
      }
    } else {
      setLocked(true);
      setCombo(0);
      flipBackRef.current = window.setTimeout(() => {
        playBounce();
        setFlippedIds([]);
        setLocked(false);
      }, 680);
    }
  };

  const matchedPairs = deck.filter((c) => c.matched).length / 2;

  return (
    <div className="mem-shell">
      <div className="arcade-controls-row">
        <div className="arcade-segmented" role="group" aria-label="Board size">
          {PRESETS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={preset.id === item.id ? "is-active" : ""}
              onClick={() => {
                playSelect();
                setPreset(item);
                resetGame(item);
              }}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="arcade-hud-strip arcade-hud-strip--inline">
          <div>
            <span>Pairs</span>
            <strong>
              {matchedPairs}/{preset.pairs}
            </strong>
          </div>
          <div>
            <span>Moves</span>
            <strong>{moves}</strong>
          </div>
          <div>
            <span>Time</span>
            <strong>{seconds}s</strong>
          </div>
          <div>
            <span>Score</span>
            <strong>{score}</strong>
          </div>
        </div>
      </div>

      <p className="arcade-status-line" role="status" aria-live="polite">
        {won
          ? `All ${preset.pairs} pairs matched in ${moves} moves and ${seconds}s — Score ${score}!`
          : combo >= 2
            ? `Streak ×${combo}! Keep matching crests.`
            : "Flip two tiles to uncover matching botanical crests."}
      </p>

      <div
        className="mem-grid"
        style={{ gridTemplateColumns: `repeat(${preset.cols}, minmax(0, 1fr))` }}
        role="grid"
        aria-label="Memory Quest cards"
      >
        {deck.map((card, idx) => {
          const isOpen = card.matched || flippedIds.includes(card.id);
          return (
            <button
              key={card.id}
              type="button"
              role="gridcell"
              className={`mem-card ${isOpen ? "is-open" : ""} ${card.matched ? "is-matched" : ""}`}
              aria-label={isOpen ? `${card.symbol} tile` : `Hidden tile ${idx + 1}`}
              disabled={card.matched}
              onClick={() => handleFlip(card)}
            >
              <span className="mem-card-back" aria-hidden="true">
                <svg viewBox="0 0 36 36">
                  <circle cx="18" cy="18" r="10" fill="none" stroke="currentColor" strokeWidth="2" />
                  <circle cx="18" cy="18" r="3" fill="currentColor" />
                </svg>
              </span>
              <span className="mem-card-front">
                <CrestIcon symbol={card.symbol} />
              </span>
            </button>
          );
        })}
      </div>

      {won ? (
        <div className="arcade-round-cta">
          <button
            type="button"
            className="universe-btn universe-btn--primary"
            onClick={() => {
              playSelect();
              resetGame(preset);
            }}
          >
            Shuffle new board
          </button>
        </div>
      ) : null}
    </div>
  );
}

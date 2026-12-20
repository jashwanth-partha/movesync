import { useCallback, useEffect, useRef, useState } from "react";
import {
  can2048Move,
  createEmpty2048,
  has2048Won,
  move2048Board,
  spawn2048Tile,
} from "../arcadeLogic.mjs";
import { progressStore } from "../../../../shared/progress/progressStore.mjs";
import {
  playBounce,
  playCelebration,
  playLantern,
  playSelect,
} from "../../../../shared/audio/soundEngine";

const TILE_STYLES = {
  0: { bg: "rgba(255, 255, 255, 0.06)", fg: "transparent" },
  2: { bg: "#eee5d5", fg: "#3f3629" },
  4: { bg: "#e8d6b8", fg: "#3a3022" },
  8: { bg: "#f0a972", fg: "#2b1606" },
  16: { bg: "#e8845a", fg: "#ffffff" },
  32: { bg: "#df6657", fg: "#ffffff" },
  64: { bg: "#cc4e49", fg: "#ffffff" },
  128: { bg: "#ecd072", fg: "#2d2408" },
  256: { bg: "#e8c456", fg: "#2a2006" },
  512: { bg: "#e2b840", fg: "#261c04" },
  1024: { bg: "#91d8bd", fg: "#102820" },
  2048: { bg: "#d9f27a", fg: "#1a2909" },
};

function startBoard() {
  return spawn2048Tile(spawn2048Tile(createEmpty2048()));
}

export default function Challenge2048Game({ restartSignal }) {
  const [board, setBoard] = useState(startBoard);
  const [prevSnapshot, setPrevSnapshot] = useState(null);
  const [score, setScore] = useState(0);
  const [wonAcknowledged, setWonAcknowledged] = useState(false);
  const [wonBanner, setWonBanner] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const startedRef = useRef(false);
  const touchStartRef = useRef(null);

  const resetGame = useCallback(() => {
    setBoard(startBoard());
    setPrevSnapshot(null);
    setScore(0);
    setWonAcknowledged(false);
    setWonBanner(false);
    setGameOver(false);
    startedRef.current = false;
  }, []);

  useEffect(() => {
    if (restartSignal > 0) resetGame();
  }, [restartSignal, resetGame]);

  const applyDirection = useCallback(
    (dir) => {
      if (gameOver || wonBanner) return;
      const res = move2048Board(board, dir);
      if (!res.moved) return;

      if (!startedRef.current) {
        startedRef.current = true;
        progressStore.dispatch({ type: "game:started", gameId: "challenge-2048" });
      }

      setPrevSnapshot({ board, score });
      const withSpawn = spawn2048Tile(res.board);
      const nextScore = score + res.gained;
      setBoard(withSpawn);
      setScore(nextScore);

      if (res.gained > 0) {
        playLantern(Math.min(7, Math.floor(Math.log2(Math.max(2, res.gained)))));
        progressStore.dispatch({
          type: "score:changed",
          gameId: "challenge-2048",
          score: nextScore,
        });
      } else {
        playSelect();
      }

      if (!wonAcknowledged && has2048Won(withSpawn)) {
        setWonBanner(true);
        playCelebration();
        progressStore.dispatch({
          type: "game:completed",
          gameId: "challenge-2048",
          score: nextScore,
        });
        return;
      }

      if (!can2048Move(withSpawn)) {
        setGameOver(true);
        playBounce();
        progressStore.dispatch({
          type: "game:completed",
          gameId: "challenge-2048",
          score: nextScore,
        });
      }
    },
    [board, gameOver, score, wonAcknowledged, wonBanner],
  );

  useEffect(() => {
    const onKeyDown = (event) => {
      const k = event.key.toLowerCase();
      if (k === "arrowleft" || k === "a") {
        event.preventDefault();
        applyDirection("left");
      } else if (k === "arrowright" || k === "d") {
        event.preventDefault();
        applyDirection("right");
      } else if (k === "arrowup" || k === "w") {
        event.preventDefault();
        applyDirection("up");
      } else if (k === "arrowdown" || k === "s") {
        event.preventDefault();
        applyDirection("down");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [applyDirection]);

  const handleUndo = () => {
    if (!prevSnapshot) return;
    playSelect();
    setBoard(prevSnapshot.board);
    setScore(prevSnapshot.score);
    setGameOver(false);
    setPrevSnapshot(null);
  };

  const handleTouchStart = (e) => {
    const t = e.touches[0];
    if (t) touchStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchEnd = (e) => {
    const start = touchStartRef.current;
    const t = e.changedTouches[0];
    if (!start || !t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.hypot(dx, dy) < 24) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      applyDirection(dx > 0 ? "right" : "left");
    } else {
      applyDirection(dy > 0 ? "down" : "up");
    }
  };

  return (
    <div className="g2048-shell">
      <div className="arcade-hud-strip">
        <div>
          <span>Score</span>
          <strong>{score}</strong>
        </div>
        <button
          type="button"
          className="arcade-ghost-btn"
          disabled={!prevSnapshot}
          onClick={handleUndo}
        >
          Undo
        </button>
        <button
          type="button"
          className="universe-btn universe-btn--primary"
          onClick={() => {
            playSelect();
            resetGame();
          }}
        >
          New board
        </button>
      </div>

      <p className="arcade-status-line" role="status" aria-live="polite">
        Use Arrow keys, WASD, swipe, or the direction pad to merge matching tiles toward 2048.
      </p>

      <div
        className="g2048-board-wrap"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <div className="g2048-grid" role="grid" aria-label="2048 board">
          {board.flatMap((row, r) =>
            row.map((value, c) => {
              const style = TILE_STYLES[value] ?? { bg: "#d9f27a", fg: "#1a2909" };
              return (
                <div
                  key={`${r}-${c}`}
                  role="gridcell"
                  className={`g2048-tile ${value > 0 ? "is-active" : ""}`}
                  style={{ background: style.bg, color: style.fg }}
                >
                  {value > 0 ? value : ""}
                </div>
              );
            }),
          )}
        </div>

        {wonBanner || gameOver ? (
          <div className="canvas-overlay">
            <h2>{wonBanner ? "You reached 2048!" : "No moves left"}</h2>
            <p>
              {wonBanner
                ? `Score: ${score}. Keep climbing for an even bigger tile or start fresh.`
                : `Final score: ${score}. Try another run!`}
            </p>
            <div className="overlay-btn-row">
              {wonBanner ? (
                <button
                  type="button"
                  className="universe-btn universe-btn--primary"
                  onClick={() => {
                    playSelect();
                    setWonAcknowledged(true);
                    setWonBanner(false);
                  }}
                >
                  Keep playing
                </button>
              ) : null}
              <button
                type="button"
                className="universe-btn universe-btn--ghost-light"
                onClick={() => {
                  playSelect();
                  resetGame();
                }}
              >
                New game
              </button>
            </div>
          </div>
        ) : null}
      </div>

      <div className="arcade-dpad" aria-label="Tile slide controls">
        <button type="button" className="dpad-up" aria-label="Slide up" onClick={() => applyDirection("up")}>
          ↑
        </button>
        <button type="button" className="dpad-left" aria-label="Slide left" onClick={() => applyDirection("left")}>
          ←
        </button>
        <button type="button" className="dpad-down" aria-label="Slide down" onClick={() => applyDirection("down")}>
          ↓
        </button>
        <button type="button" className="dpad-right" aria-label="Slide right" onClick={() => applyDirection("right")}>
          →
        </button>
      </div>
    </div>
  );
}

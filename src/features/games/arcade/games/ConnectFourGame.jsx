import { useCallback, useEffect, useRef, useState } from "react";
import {
  C4_COLS,
  C4_ROWS,
  checkConnectFourWinner,
  createConnectFourBoard,
  dropConnectFourDisc,
  pickConnectFourBotColumn,
} from "../arcadeLogic.mjs";
import { progressStore } from "../../../../shared/progress/progressStore.mjs";
import {
  playBounce,
  playCelebration,
  playSelect,
} from "../../../../shared/audio/soundEngine";

export default function ConnectFourGame({ restartSignal }) {
  const [mode, setMode] = useState("bot"); // "bot" | "local"
  const [board, setBoard] = useState(createConnectFourBoard);
  const [turn, setTurn] = useState(1); // 1 = Gold, 2 = Coral
  const [hoverCol, setHoverCol] = useState(3);
  const [outcome, setOutcome] = useState({ winner: null, line: null });
  const [scores, setScores] = useState({ p1: 0, p2: 0, draw: 0 });
  const botTimerRef = useRef(null);
  const startedRef = useRef(false);

  const clearTimer = useCallback(() => {
    if (botTimerRef.current) {
      window.clearTimeout(botTimerRef.current);
      botTimerRef.current = null;
    }
  }, []);

  const resetGame = useCallback(() => {
    clearTimer();
    setBoard(createConnectFourBoard());
    setTurn(1);
    setOutcome({ winner: null, line: null });
    startedRef.current = false;
  }, [clearTimer]);

  useEffect(() => {
    if (restartSignal > 0) resetGame();
  }, [restartSignal, resetGame]);

  useEffect(() => clearTimer, [clearTimer]);

  const finishRound = useCallback(
    (result) => {
      setOutcome(result);
      setScores((prev) => {
        const next = { ...prev };
        if (result.winner === 1) next.p1 += 1;
        else if (result.winner === 2) next.p2 += 1;
        else next.draw += 1;
        if (result.winner === 1) {
          progressStore.dispatch({
            type: "game:completed",
            gameId: "connect-four",
            score: next.p1,
          });
        }
        return next;
      });
      if (result.winner === 1 || (mode === "local" && result.winner === 2)) {
        playCelebration();
      } else {
        playBounce();
      }
    },
    [mode],
  );

  const applyDrop = useCallback(
    (col, player) => {
      if (outcome.winner) return false;
      const dropped = dropConnectFourDisc(board, col, player);
      if (!dropped) return false;

      if (!startedRef.current) {
        startedRef.current = true;
        progressStore.dispatch({ type: "game:started", gameId: "connect-four" });
      }

      setBoard(dropped.board);
      playBounce();

      const result = checkConnectFourWinner(dropped.board);
      if (result.winner) {
        finishRound(result);
      } else {
        setTurn(player === 1 ? 2 : 1);
      }
      return true;
    },
    [board, finishRound, outcome.winner],
  );

  const handleColumnClick = useCallback(
    (col) => {
      if (outcome.winner) return;
      if (mode === "bot" && turn !== 1) return;
      applyDrop(col, turn);
    },
    [applyDrop, mode, outcome.winner, turn],
  );

  useEffect(() => {
    if (mode !== "bot" || turn !== 2 || outcome.winner) return undefined;
    botTimerRef.current = window.setTimeout(() => {
      const col = pickConnectFourBotColumn(board, 2, 1);
      if (col >= 0) applyDrop(col, 2);
    }, 360);
    return clearTimer;
  }, [applyDrop, board, clearTimer, mode, outcome.winner, turn]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key >= "1" && event.key <= "7") {
        handleColumnClick(Number(event.key) - 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleColumnClick]);

  const isWinningCell = (r, c) =>
    Boolean(outcome.line?.some(([wr, wc]) => wr === r && wc === c));

  const statusText = outcome.winner
    ? outcome.winner === "draw"
      ? "Board full — draw!"
      : outcome.winner === 1
        ? "Amber (Player 1) connects four!"
        : mode === "bot"
          ? "Miku (Coral) connects four."
          : "Coral (Player 2) connects four!"
    : mode === "bot"
      ? turn === 1
        ? "Your turn (Amber) — click a column or press 1–7."
        : "Miku is lining up a drop..."
      : `${turn === 1 ? "Amber" : "Coral"}'s turn — click a column or press 1–7.`;

  return (
    <div className="c4-shell">
      <div className="arcade-controls-row">
        <div className="arcade-segmented" role="group" aria-label="Game mode">
          <button
            type="button"
            className={mode === "bot" ? "is-active" : ""}
            onClick={() => {
              playSelect();
              setMode("bot");
              setScores({ p1: 0, p2: 0, draw: 0 });
              resetGame();
            }}
          >
            vs Miku Bot
          </button>
          <button
            type="button"
            className={mode === "local" ? "is-active" : ""}
            onClick={() => {
              playSelect();
              setMode("local");
              setScores({ p1: 0, p2: 0, draw: 0 });
              resetGame();
            }}
          >
            2 Players
          </button>
        </div>

        <div className="arcade-scoreboard">
          <span className="c4-chip c4-chip--p1">Amber: {scores.p1}</span>
          <span className="c4-chip c4-chip--draw">Draws: {scores.draw}</span>
          <span className="c4-chip c4-chip--p2">
            {mode === "bot" ? "Miku" : "Coral"}: {scores.p2}
          </span>
        </div>
      </div>

      <p className="arcade-status-line" role="status" aria-live="polite">
        {statusText}
      </p>

      <div className="c4-board-wrap">
        <div className="c4-col-buttons" role="group" aria-label="Drop disc columns">
          {Array.from({ length: C4_COLS }, (_, col) => {
            const full = Boolean(board[0][col]);
            return (
              <button
                key={col}
                type="button"
                className={`c4-col-btn ${hoverCol === col && !full && !outcome.winner ? "is-hovered" : ""}`}
                disabled={full || Boolean(outcome.winner) || (mode === "bot" && turn === 2)}
                aria-label={`Drop in column ${col + 1}`}
                onMouseEnter={() => setHoverCol(col)}
                onFocus={() => setHoverCol(col)}
                onClick={() => handleColumnClick(col)}
              >
                <span className={`c4-preview-disc ${turn === 1 ? "is-p1" : "is-p2"}`} aria-hidden="true" />
                <span className="c4-col-num">{col + 1}</span>
              </button>
            );
          })}
        </div>

        <div className="c4-frame" role="grid" aria-label="Connect Four board">
          {Array.from({ length: C4_ROWS }, (_, row) =>
            Array.from({ length: C4_COLS }, (_, col) => {
              const cell = board[row][col];
              const winning = isWinningCell(row, col);
              return (
                <button
                  key={`${row}-${col}`}
                  type="button"
                  tabIndex={-1}
                  className={`c4-slot ${winning ? "is-win" : ""}`}
                  aria-label={`Row ${row + 1} column ${col + 1}`}
                  onMouseEnter={() => setHoverCol(col)}
                  onClick={() => handleColumnClick(col)}
                >
                  {cell ? (
                    <span className={`c4-disc ${cell === 1 ? "is-p1" : "is-p2"} ${winning ? "is-win" : ""}`} />
                  ) : null}
                </button>
              );
            }),
          )}
        </div>
      </div>

      {outcome.winner ? (
        <div className="arcade-round-cta">
          <button
            type="button"
            className="universe-btn universe-btn--primary"
            onClick={() => {
              playSelect();
              resetGame();
            }}
          >
            Drop again
          </button>
        </div>
      ) : null}
    </div>
  );
}

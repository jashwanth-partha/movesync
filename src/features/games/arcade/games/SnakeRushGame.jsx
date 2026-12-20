import { useCallback, useEffect, useRef, useState } from "react";
import { SNAKE_GRID, stepSnake } from "../arcadeLogic.mjs";
import { progressStore } from "../../../../shared/progress/progressStore.mjs";
import {
  playBounce,
  playCelebration,
  playLantern,
  playSelect,
} from "../../../../shared/audio/soundEngine";

const INITIAL_SNAKE = () => [
  { x: 9, y: 9 },
  { x: 8, y: 9 },
  { x: 7, y: 9 },
];

function spawnFood(snake, isBonus = false) {
  const occupied = new Set(snake.map((s) => `${s.x}-${s.y}`));
  const empties = [];
  for (let y = 0; y < SNAKE_GRID; y += 1) {
    for (let x = 0; x < SNAKE_GRID; x += 1) {
      if (!occupied.has(`${x}-${y}`)) empties.push({ x, y });
    }
  }
  if (!empties.length) return null;
  const pick = empties[Math.floor(Math.random() * empties.length)];
  return { ...pick, bonus: isBonus };
}

export default function SnakeRushGame({ restartSignal }) {
  const canvasRef = useRef(null);
  const rafRef = useRef(null);
  const touchStartRef = useRef(null);
  const stateRef = useRef({
    snake: INITIAL_SNAKE(),
    dir: { x: 1, y: 0 },
    nextDir: { x: 1, y: 0 },
    food: { x: 13, y: 9, bonus: false },
    score: 0,
    level: 1,
    accumulator: 0,
    lastTs: 0,
    status: "ready", // "ready" | "playing" | "paused" | "over"
  });

  const [ui, setUi] = useState({
    score: 0,
    level: 1,
    length: 3,
    status: "ready",
  });

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const size = canvas.width;
    const cell = size / SNAKE_GRID;
    const st = stateRef.current;

    // Background orchard floor
    ctx.fillStyle = "#10281e";
    ctx.fillRect(0, 0, size, size);

    // Subtle checker grid
    for (let y = 0; y < SNAKE_GRID; y += 1) {
      for (let x = 0; x < SNAKE_GRID; x += 1) {
        ctx.fillStyle = (x + y) % 2 === 0 ? "#133024" : "#0f261d";
        ctx.fillRect(x * cell, y * cell, cell, cell);
      }
    }

    // Food
    if (st.food) {
      const fx = (st.food.x + 0.5) * cell;
      const fy = (st.food.y + 0.5) * cell;
      ctx.beginPath();
      ctx.arc(fx, fy, cell * (st.food.bonus ? 0.42 : 0.34), 0, Math.PI * 2);
      ctx.fillStyle = st.food.bonus ? "#f2c879" : "#ef798a";
      ctx.fill();
      if (st.food.bonus) {
        ctx.beginPath();
        ctx.arc(fx, fy, cell * 0.56, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(242, 200, 121, 0.22)";
        ctx.fill();
      }
    }

    // Snake body
    st.snake.forEach((seg, idx) => {
      const pad = idx === 0 ? 1.2 : 2.2;
      const x = seg.x * cell + pad;
      const y = seg.y * cell + pad;
      const w = cell - pad * 2;
      ctx.fillStyle = idx === 0 ? "#d9f27a" : idx % 2 === 0 ? "#5ed08c" : "#44b374";
      ctx.beginPath();
      ctx.roundRect(x, y, w, w, idx === 0 ? 7 : 5);
      ctx.fill();

      if (idx === 0) {
        const cx = seg.x * cell + cell / 2;
        const cy = seg.y * cell + cell / 2;
        const ex = st.dir.x * (cell * 0.16);
        const ey = st.dir.y * (cell * 0.16);
        const px = -st.dir.y * (cell * 0.17);
        const py = st.dir.x * (cell * 0.17);
        ctx.fillStyle = "#10281e";
        ctx.beginPath();
        ctx.arc(cx + ex + px, cy + ey + py, Math.max(2, cell * 0.08), 0, Math.PI * 2);
        ctx.arc(cx + ex - px, cy + ey - py, Math.max(2, cell * 0.08), 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }, []);

  const resetGame = useCallback(
    (autoStart = false) => {
      const snake = INITIAL_SNAKE();
      stateRef.current = {
        snake,
        dir: { x: 1, y: 0 },
        nextDir: { x: 1, y: 0 },
        food: spawnFood(snake, false),
        score: 0,
        level: 1,
        accumulator: 0,
        lastTs: 0,
        status: autoStart ? "playing" : "ready",
      };
      setUi({ score: 0, level: 1, length: 3, status: autoStart ? "playing" : "ready" });
      if (autoStart) {
        progressStore.dispatch({ type: "game:started", gameId: "snake-rush" });
      }
      drawFrame();
    },
    [drawFrame],
  );

  const changeDirection = useCallback((dx, dy) => {
    const st = stateRef.current;
    if (st.dir.x === -dx && st.dir.y === -dy) return;
    st.nextDir = { x: dx, y: dy };
    if (st.status === "ready") {
      st.status = "playing";
      progressStore.dispatch({ type: "game:started", gameId: "snake-rush" });
      setUi((prev) => ({ ...prev, status: "playing" }));
    }
  }, []);

  const togglePause = useCallback(() => {
    const st = stateRef.current;
    if (st.status === "playing") {
      st.status = "paused";
      setUi((prev) => ({ ...prev, status: "paused" }));
    } else if (st.status === "paused") {
      st.status = "playing";
      st.lastTs = 0;
      setUi((prev) => ({ ...prev, status: "playing" }));
    }
  }, []);

  useEffect(() => {
    if (restartSignal > 0) resetGame(false);
  }, [restartSignal, resetGame]);

  useEffect(() => {
    drawFrame();
    const tick = (ts) => {
      const st = stateRef.current;
      if (st.status === "playing") {
        if (!st.lastTs) st.lastTs = ts;
        const delta = Math.min(80, ts - st.lastTs);
        st.lastTs = ts;
        st.accumulator += delta;

        const stepMs = Math.max(72, 165 - (st.level - 1) * 12);
        while (st.accumulator >= stepMs && st.status === "playing") {
          st.accumulator -= stepMs;
          st.dir = st.nextDir;
          const res = stepSnake(st.snake, st.dir, st.food, SNAKE_GRID);
          if (res.status === "collision") {
            st.status = "over";
            playBounce();
            progressStore.dispatch({
              type: "game:completed",
              gameId: "snake-rush",
              score: st.score,
            });
            setUi({
              score: st.score,
              level: st.level,
              length: st.snake.length,
              status: "over",
            });
            break;
          }

          st.snake = res.snake;
          if (res.ate) {
            const pts = st.food?.bonus ? 30 : 10;
            st.score += pts;
            st.level = 1 + Math.floor(st.score / 60);
            const nextBonus = st.score > 0 && st.score % 50 === 0;
            st.food = spawnFood(st.snake, nextBonus);
            progressStore.dispatch({
              type: "score:changed",
              gameId: "snake-rush",
              score: st.score,
            });
            if (pts === 30) playCelebration();
            else playLantern(st.level);

            setUi({
              score: st.score,
              level: st.level,
              length: st.snake.length,
              status: st.status,
            });
          }
        }
      }
      drawFrame();
      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    };
  }, [drawFrame]);

  useEffect(() => {
    const onKeyDown = (event) => {
      const k = event.key.toLowerCase();
      if (k === "arrowup" || k === "w") {
        event.preventDefault();
        changeDirection(0, -1);
      } else if (k === "arrowdown" || k === "s") {
        event.preventDefault();
        changeDirection(0, 1);
      } else if (k === "arrowleft" || k === "a") {
        event.preventDefault();
        changeDirection(-1, 0);
      } else if (k === "arrowright" || k === "d") {
        event.preventDefault();
        changeDirection(1, 0);
      } else if (event.code === "Space") {
        event.preventDefault();
        if (stateRef.current.status === "ready" || stateRef.current.status === "over") {
          playSelect();
          resetGame(true);
        } else {
          togglePause();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [changeDirection, resetGame, togglePause]);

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
    if (Math.hypot(dx, dy) < 22) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      changeDirection(dx > 0 ? 1 : -1, 0);
    } else {
      changeDirection(0, dy > 0 ? 1 : -1);
    }
  };

  return (
    <div className="snake-shell">
      <div className="arcade-hud-strip">
        <div>
          <span>Score</span>
          <strong>{ui.score}</strong>
        </div>
        <div>
          <span>Speed Lv</span>
          <strong>{ui.level}</strong>
        </div>
        <div>
          <span>Length</span>
          <strong>{ui.length}</strong>
        </div>
        <button
          type="button"
          className="arcade-ghost-btn"
          disabled={ui.status !== "playing" && ui.status !== "paused"}
          onClick={togglePause}
        >
          {ui.status === "paused" ? "Resume" : "Pause"}
        </button>
      </div>

      <div
        className="snake-canvas-wrap"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <canvas
          ref={canvasRef}
          width={432}
          height={432}
          className="snake-canvas"
          aria-label="Snake Rush game board"
        />

        {ui.status !== "playing" ? (
          <div className="canvas-overlay">
            <h2>
              {ui.status === "ready"
                ? "Snake Rush"
                : ui.status === "paused"
                  ? "Paused"
                  : "Game Over"}
            </h2>
            <p>
              {ui.status === "ready"
                ? "Collect berries (+10) and golden starfruits (+30). Speed climbs every 60 points."
                : ui.status === "paused"
                  ? "Take a breather — press Space or Resume to continue."
                  : `Final score: ${ui.score} · Length: ${ui.length}`}
            </p>
            <button
              type="button"
              className="universe-btn universe-btn--primary"
              onClick={() => {
                playSelect();
                if (ui.status === "paused") togglePause();
                else resetGame(true);
              }}
            >
              {ui.status === "paused" ? "Resume" : ui.status === "over" ? "Play again" : "Start rush"}
            </button>
          </div>
        ) : null}
      </div>

      <div className="arcade-dpad" aria-label="Direction controls">
        <button type="button" className="dpad-up" aria-label="Up" onClick={() => changeDirection(0, -1)}>
          ↑
        </button>
        <button type="button" className="dpad-left" aria-label="Left" onClick={() => changeDirection(-1, 0)}>
          ←
        </button>
        <button type="button" className="dpad-down" aria-label="Down" onClick={() => changeDirection(0, 1)}>
          ↓
        </button>
        <button type="button" className="dpad-right" aria-label="Right" onClick={() => changeDirection(1, 0)}>
          →
        </button>
      </div>
    </div>
  );
}

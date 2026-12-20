import { useCallback, useEffect, useRef, useState } from "react";
import { buildBrickLayout } from "../arcadeLogic.mjs";
import { progressStore } from "../../../../shared/progress/progressStore.mjs";
import {
  playBounce,
  playCelebration,
  playLantern,
  playSelect,
} from "../../../../shared/audio/soundEngine";

const WIDTH = 480;
const HEIGHT = 360;
const BRICK_COLORS = ["#f0b5c4", "#f2c879", "#91d8bd", "#91b9e7", "#b6a0e0", "#d9f27a"];

function makeInitialState(level = 1, score = 0, lives = 3) {
  return {
    level,
    score,
    lives,
    paddleX: WIDTH / 2 - 44,
    paddleW: 88,
    wideTimer: 0,
    ballX: WIDTH / 2,
    ballY: HEIGHT - 48,
    vx: 2.9 * (Math.random() > 0.5 ? 1 : -1),
    vy: -3.6,
    bricks: buildBrickLayout(level),
    powerUps: [],
    keys: { left: false, right: false },
    status: "ready", // "ready" | "playing" | "paused" | "cleared" | "over"
  };
}

export default function BrickBreakerGame({ restartSignal }) {
  const canvasRef = useRef(null);
  const rafRef = useRef(null);
  const stateRef = useRef(makeInitialState(1, 0, 3));
  const [ui, setUi] = useState({
    score: 0,
    lives: 3,
    level: 1,
    status: "ready",
  });

  const syncUi = useCallback(() => {
    const st = stateRef.current;
    setUi({
      score: st.score,
      lives: st.lives,
      level: st.level,
      status: st.status,
    });
  }, []);

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const st = stateRef.current;

    ctx.fillStyle = "#12202d";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Bricks
    const cols = 8;
    const gap = 6;
    const padX = 24;
    const padY = 34;
    const brickW = (WIDTH - padX * 2 - gap * (cols - 1)) / cols;
    const brickH = 18;

    st.bricks.forEach((b) => {
      if (!b.alive) return;
      const x = padX + b.col * (brickW + gap);
      const y = padY + b.row * (brickH + gap);
      ctx.fillStyle = BRICK_COLORS[b.row % BRICK_COLORS.length];
      ctx.globalAlpha = b.hp > 1 ? 1 : 0.9;
      ctx.beginPath();
      ctx.roundRect(x, y, brickW, brickH, 5);
      ctx.fill();
      if (b.hp > 1) {
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    });

    // Power-ups
    st.powerUps.forEach((p) => {
      ctx.fillStyle = p.kind === "wide" ? "#91d8bd" : "#f0b5c4";
      ctx.beginPath();
      ctx.roundRect(p.x - 10, p.y - 7, 20, 14, 7);
      ctx.fill();
      ctx.fillStyle = "#12202d";
      ctx.font = "700 10px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(p.kind === "wide" ? "W" : "+", p.x, p.y + 3.5);
    });

    // Paddle
    ctx.fillStyle = st.wideTimer > 0 ? "#91d8bd" : "#d9f27a";
    ctx.beginPath();
    ctx.roundRect(st.paddleX, HEIGHT - 28, st.paddleW, 12, 6);
    ctx.fill();

    // Ball
    ctx.fillStyle = "#fdf8ec";
    ctx.beginPath();
    ctx.arc(st.ballX, st.ballY, 7, 0, Math.PI * 2);
    ctx.fill();
  }, []);

  const resetAll = useCallback(
    (autoStart = false) => {
      const next = makeInitialState(1, 0, 3);
      if (autoStart) {
        next.status = "playing";
        progressStore.dispatch({ type: "game:started", gameId: "brick-breaker" });
      }
      stateRef.current = next;
      syncUi();
      drawFrame();
    },
    [drawFrame, syncUi],
  );

  const startNextLevel = useCallback(() => {
    const st = stateRef.current;
    const next = makeInitialState(st.level + 1, st.score, st.lives);
    next.status = "playing";
    stateRef.current = next;
    syncUi();
  }, [syncUi]);

  useEffect(() => {
    if (restartSignal > 0) resetAll(false);
  }, [restartSignal, resetAll]);

  useEffect(() => {
    const step = () => {
      const st = stateRef.current;
      if (st.status === "playing") {
        // Keyboard paddle
        if (st.keys.left) st.paddleX -= 6.2;
        if (st.keys.right) st.paddleX += 6.2;
        st.paddleX = Math.max(8, Math.min(WIDTH - st.paddleW - 8, st.paddleX));

        if (st.wideTimer > 0) {
          st.wideTimer -= 1;
          if (st.wideTimer === 0) st.paddleW = 88;
        }

        // Ball motion
        st.ballX += st.vx;
        st.ballY += st.vy;

        if (st.ballX <= 7 || st.ballX >= WIDTH - 7) {
          st.vx = -st.vx;
          st.ballX = Math.max(7, Math.min(WIDTH - 7, st.ballX));
        }
        if (st.ballY <= 7) {
          st.vy = Math.abs(st.vy);
        }

        // Paddle collision
        const py = HEIGHT - 28;
        if (
          st.vy > 0 &&
          st.ballY + 7 >= py &&
          st.ballY - 7 <= py + 12 &&
          st.ballX >= st.paddleX &&
          st.ballX <= st.paddleX + st.paddleW
        ) {
          const hitNorm = (st.ballX - (st.paddleX + st.paddleW / 2)) / (st.paddleW / 2);
          const speed = Math.min(6.4, Math.hypot(st.vx, st.vy) + 0.08);
          const angle = hitNorm * 1.15;
          st.vx = Math.sin(angle) * speed;
          st.vy = -Math.max(2.6, Math.cos(angle) * speed);
          st.ballY = py - 7;
          playBounce();
        }

        // Brick collisions
        const cols = 8;
        const gap = 6;
        const padX = 24;
        const padY = 34;
        const brickW = (WIDTH - padX * 2 - gap * (cols - 1)) / cols;
        const brickH = 18;
        let aliveCount = 0;

        for (let i = 0; i < st.bricks.length; i += 1) {
          const b = st.bricks[i];
          if (!b.alive) continue;
          const x = padX + b.col * (brickW + gap);
          const y = padY + b.row * (brickH + gap);
          if (
            st.ballX + 7 > x &&
            st.ballX - 7 < x + brickW &&
            st.ballY + 7 > y &&
            st.ballY - 7 < y + brickH
          ) {
            b.hp -= 1;
            st.vy = -st.vy;
            if (b.hp <= 0) {
              b.alive = false;
              st.score += 15;
              playLantern(b.row + 1);
              progressStore.dispatch({
                type: "score:changed",
                gameId: "brick-breaker",
                score: st.score,
              });
              if (Math.random() < 0.16) {
                st.powerUps.push({
                  x: x + brickW / 2,
                  y: y + brickH / 2,
                  kind: Math.random() < 0.7 ? "wide" : "life",
                });
              }
            } else {
              st.score += 5;
              playBounce();
            }
            syncUi();
          }
          if (b.alive) aliveCount += 1;
        }

        // Falling power-ups
        st.powerUps = st.powerUps.filter((p) => {
          p.y += 2.3;
          const caught =
            p.y >= py - 6 &&
            p.y <= py + 18 &&
            p.x >= st.paddleX - 8 &&
            p.x <= st.paddleX + st.paddleW + 8;
          if (caught) {
            if (p.kind === "wide") {
              st.paddleW = 132;
              st.wideTimer = 460;
            } else {
              st.lives = Math.min(5, st.lives + 1);
            }
            playCelebration();
            syncUi();
            return false;
          }
          return p.y < HEIGHT + 16;
        });

        // Level clear
        if (aliveCount === 0) {
          st.status = "cleared";
          st.score += 100;
          playCelebration();
          progressStore.dispatch({
            type: "game:completed",
            gameId: "brick-breaker",
            score: st.score,
          });
          syncUi();
        }

        // Missed bottom
        if (st.ballY > HEIGHT + 14) {
          st.lives -= 1;
          if (st.lives <= 0) {
            st.status = "over";
            playBounce();
            progressStore.dispatch({
              type: "game:completed",
              gameId: "brick-breaker",
              score: st.score,
            });
          } else {
            st.ballX = st.paddleX + st.paddleW / 2;
            st.ballY = HEIGHT - 48;
            st.vx = 2.9 * (Math.random() > 0.5 ? 1 : -1);
            st.vy = -3.6;
            playBounce();
          }
          syncUi();
        }
      }

      drawFrame();
      rafRef.current = window.requestAnimationFrame(step);
    };

    drawFrame();
    rafRef.current = window.requestAnimationFrame(step);
    return () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    };
  }, [drawFrame, syncUi]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") {
        stateRef.current.keys.left = true;
      } else if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") {
        stateRef.current.keys.right = true;
      } else if (e.code === "Space") {
        const st = stateRef.current;
        if (st.status === "ready" || st.status === "over") {
          e.preventDefault();
          resetAll(true);
        } else if (st.status === "cleared") {
          e.preventDefault();
          startNextLevel();
        }
      }
    };
    const onKeyUp = (e) => {
      if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") {
        stateRef.current.keys.left = false;
      } else if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") {
        stateRef.current.keys.right = false;
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [resetAll, startNextLevel]);

  const movePaddleToClientX = (clientX) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const normX = ((clientX - rect.left) / rect.width) * WIDTH;
    const st = stateRef.current;
    st.paddleX = Math.max(8, Math.min(WIDTH - st.paddleW - 8, normX - st.paddleW / 2));
  };

  return (
    <div className="brick-shell">
      <div className="arcade-hud-strip">
        <div>
          <span>Score</span>
          <strong>{ui.score}</strong>
        </div>
        <div>
          <span>Level</span>
          <strong>{ui.level}</strong>
        </div>
        <div>
          <span>Lives</span>
          <strong>{ui.lives}</strong>
        </div>
        <button
          type="button"
          className="arcade-ghost-btn"
          disabled={ui.status !== "playing" && ui.status !== "paused"}
          onClick={() => {
            const st = stateRef.current;
            st.status = st.status === "paused" ? "playing" : "paused";
            syncUi();
          }}
        >
          {ui.status === "paused" ? "Resume" : "Pause"}
        </button>
      </div>

      <div className="brick-canvas-wrap">
        <canvas
          ref={canvasRef}
          width={WIDTH}
          height={HEIGHT}
          className="brick-canvas"
          aria-label="Brick Breaker game canvas"
          onPointerMove={(e) => movePaddleToClientX(e.clientX)}
          onPointerDown={(e) => movePaddleToClientX(e.clientX)}
        />

        {ui.status !== "playing" ? (
          <div className="canvas-overlay">
            <h2>
              {ui.status === "ready"
                ? "Brick Breaker"
                : ui.status === "paused"
                  ? "Paused"
                  : ui.status === "cleared"
                    ? `Level ${ui.level} cleared!`
                    : "Game Over"}
            </h2>
            <p>
              {ui.status === "ready"
                ? "Slide the paddle with mouse, touch, or Arrow keys. Catch W (wide paddle) & + (extra life)."
                : ui.status === "cleared"
                  ? `Score: ${ui.score}. Ready for a tougher prism wall?`
                  : ui.status === "paused"
                    ? "Take a break whenever you like."
                    : `Final score: ${ui.score} · Reached Level ${ui.level}`}
            </p>
            <button
              type="button"
              className="universe-btn universe-btn--primary"
              onClick={() => {
                playSelect();
                if (ui.status === "paused") {
                  stateRef.current.status = "playing";
                  syncUi();
                } else if (ui.status === "cleared") {
                  startNextLevel();
                } else {
                  resetAll(true);
                }
              }}
            >
              {ui.status === "paused"
                ? "Resume"
                : ui.status === "cleared"
                  ? `Play Level ${ui.level + 1}`
                  : ui.status === "over"
                    ? "Play again"
                    : "Launch ball"}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

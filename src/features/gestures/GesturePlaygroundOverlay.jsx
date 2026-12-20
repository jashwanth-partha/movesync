import { useEffect, useRef, useState } from "react";
import { playChime, playSelect, playSuccess } from "../../shared/audio/soundEngine";

const ROUND_SECONDS = 45;
const TARGET_COLORS = ["#7cf7d4", "#f4c87a", "#f0b5c4", "#8ec5ff"];

function makeTarget(id, width, height) {
  const padX = Math.min(130, width * 0.16);
  const padTop = 120;
  const padBottom = 160;
  const usableW = Math.max(120, width - padX * 2);
  const usableH = Math.max(120, height - padTop - padBottom);
  const golden = Math.random() < 0.22;
  return {
    id,
    x: padX + Math.random() * usableW,
    y: padTop + Math.random() * usableH,
    r: golden ? 28 : 34 + Math.random() * 12,
    color: golden ? "#ffd966" : TARGET_COLORS[Math.floor(Math.random() * TARGET_COLORS.length)],
    golden,
    age: 0,
    life: golden ? 4.4 : 6.2,
    phase: Math.random() * Math.PI * 2,
  };
}

export default function GesturePlaygroundOverlay({ handStreamRef }) {
  const canvasRef = useRef(null);
  const [phase, setPhase] = useState("ready"); // ready | playing | finished
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [best, setBest] = useState(0);
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const stateRef = useRef({
    phase: "ready",
    score: 0,
    combo: 0,
    timeLeft: ROUND_SECONDS,
    nextId: 1,
    targets: [],
    pops: [],
    spawnTimer: 0,
  });

  useEffect(() => {
    stateRef.current.phase = phase;
  }, [phase]);

  const startRound = () => {
    playSelect();
    stateRef.current.score = 0;
    stateRef.current.combo = 0;
    stateRef.current.timeLeft = ROUND_SECONDS;
    stateRef.current.targets = [];
    stateRef.current.pops = [];
    stateRef.current.spawnTimer = 0.05;
    stateRef.current.phase = "playing";
    setScore(0);
    setCombo(0);
    setTimeLeft(ROUND_SECONDS);
    setPhase("playing");
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    let rafId = 0;
    let width = 1;
    let height = 1;
    let lastTime = performance.now();
    let hudTimer = 0;
    const pointer = { active: false, x: -999, y: -999 };

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth || window.innerWidth;
      height = canvas.clientHeight || window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function hitTestPoint(px, py) {
      const st = stateRef.current;
      if (st.phase !== "playing") return;
      for (let i = st.targets.length - 1; i >= 0; i -= 1) {
        const t = st.targets[i];
        const dx = px - t.x;
        const dy = py - t.y;
        if (dx * dx + dy * dy <= (t.r + 18) * (t.r + 18)) {
          st.targets.splice(i, 1);
          st.combo += 1;
          const pts = (t.golden ? 30 : 10) + Math.min(st.combo, 8) * 3;
          st.score += pts;
          st.pops.push({
            x: t.x,
            y: t.y,
            r: t.r,
            color: t.color,
            label: `+${pts}`,
            life: 0,
          });
          playChime(t.golden ? 659 : 440 + Math.min(st.combo, 6) * 42);
        }
      }
    }

    const onPointerMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      pointer.active = true;
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      hitTestPoint(pointer.x, pointer.y);
    };
    const onPointerDown = (e) => {
      const rect = canvas.getBoundingClientRect();
      pointer.active = true;
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      hitTestPoint(pointer.x, pointer.y);
    };

    resize();
    window.addEventListener("resize", resize);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerdown", onPointerDown);

    function frame(now) {
      rafId = requestAnimationFrame(frame);
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const st = stateRef.current;

      ctx.clearRect(0, 0, width, height);

      if (st.phase === "playing") {
        st.timeLeft = Math.max(0, st.timeLeft - dt);
        st.spawnTimer -= dt;
        if (st.spawnTimer <= 0 && st.targets.length < 5) {
          st.targets.push(makeTarget(st.nextId, width, height));
          st.nextId += 1;
          st.spawnTimer = Math.max(0.55, 1.15 - (ROUND_SECONDS - st.timeLeft) * 0.012);
        }

        // Real hand hits (primary & secondary hands!)
        const stream = handStreamRef?.current;
        if (stream?.primary?.visible) {
          hitTestPoint(stream.primary.x * width, stream.primary.y * height);
        }
        if (stream?.secondary?.visible) {
          hitTestPoint(stream.secondary.x * width, stream.secondary.y * height);
        }

        for (let i = st.targets.length - 1; i >= 0; i -= 1) {
          const t = st.targets[i];
          t.age += dt;
          t.y += Math.sin(t.age * 2.1 + t.phase) * 14 * dt;
          if (t.age >= t.life) {
            st.targets.splice(i, 1);
            st.combo = 0;
          }
        }

        if (st.timeLeft <= 0) {
          st.phase = "finished";
          setPhase("finished");
          setScore(st.score);
          setCombo(0);
          setTimeLeft(0);
          setBest((prev) => Math.max(prev, st.score));
          playSuccess();
        }
      }

      // Draw active chime targets
      st.targets.forEach((t) => {
        const lifeRatio = Math.max(0, 1 - t.age / t.life);
        const popScale = Math.min(1, t.age * 4.5);
        const radius = t.r * popScale;

        ctx.save();
        ctx.translate(t.x, t.y);
        // Outer shrinking timer arc
        ctx.strokeStyle = t.color;
        ctx.globalAlpha = 0.85;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, radius + 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * lifeRatio);
        ctx.stroke();

        // Translucent target disk
        ctx.fillStyle = t.color;
        ctx.globalAlpha = 0.24;
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.fill();

        // Crisp inner ring
        ctx.strokeStyle = t.golden ? "#fff7d1" : "#f4fffb";
        ctx.globalAlpha = 0.92;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.56, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = "#ffffff";
        ctx.globalAlpha = 0.95;
        ctx.beginPath();
        ctx.arc(0, 0, t.golden ? 6 : 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // Draw pop bursts
      for (let i = st.pops.length - 1; i >= 0; i -= 1) {
        const p = st.pops[i];
        p.life += dt;
        const progress = p.life / 0.6;
        if (progress >= 1) {
          st.pops.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.strokeStyle = p.color;
        ctx.globalAlpha = 1 - progress;
        ctx.lineWidth = 3.5 * (1 - progress) + 1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r + progress * 46, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = "#ffffff";
        ctx.font = "700 18px Fredoka, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(p.label, p.x, p.y - progress * 34);
        ctx.restore();
      }

      // Draw subtle hand reticle cursor
      const stream = handStreamRef?.current;
      if (stream?.primary?.visible) {
        const hx = stream.primary.x * width;
        const hy = stream.primary.y * height;
        ctx.save();
        ctx.strokeStyle = "#d9f27a";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(hx, hy, 18, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      hudTimer += dt;
      if (hudTimer >= 0.14 && st.phase === "playing") {
        hudTimer = 0;
        setScore(st.score);
        setCombo(st.combo);
        setTimeLeft(Math.ceil(st.timeLeft));
      }
    }

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerdown", onPointerDown);
    };
  }, [handStreamRef]);

  return (
    <div className="gesture-stage-overlay" aria-label="Gesture Playground target arena">
      <canvas ref={canvasRef} className="gesture-stage-canvas" />

      {phase === "playing" ? (
        <div className="gesture-mini-hud">
          <div className="gesture-mini-metrics">
            <span>
              <small>Score</small> <strong>{score}</strong>
            </span>
            <span>
              <small>Combo</small> <strong>×{Math.max(1, combo)}</strong>
            </span>
            <span>
              <small>Time</small> <strong>{timeLeft}s</strong>
            </span>
          </div>
        </div>
      ) : (
        <div className="gesture-center-prompt">
          <p className="gesture-prompt-kicker">
            {phase === "finished" ? `Round Complete · Best ${Math.max(best, score)}` : "Target Chime Arena · 45 Seconds"}
          </p>
          <h2>{phase === "finished" ? `You scored ${score}` : "Pop every glowing chime ring."}</h2>
          <p>
            Sweep your tracked hand cursor across floating rings — or glide your
            pointer / finger — to stack combos before they fade.
          </p>
          <button
            type="button"
            className="universe-btn universe-btn--primary"
            onClick={startRound}
          >
            {phase === "finished" ? "Play again" : "Start arena"}
          </button>
        </div>
      )}
    </div>
  );
}

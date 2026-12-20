import { useEffect, useRef, useState } from "react";
import { playChime, playSelect } from "../../shared/audio/soundEngine";

const PALETTES = [
  { id: "aurora", label: "Aurora", colors: ["#7cf7d4", "#8ec5ff", "#d9f27a"] },
  { id: "sunset", label: "Solar", colors: ["#f4c87a", "#f0909e", "#ffdcb0"] },
  { id: "berry", label: "Nebula", colors: ["#c9a6ff", "#f0b5c4", "#7cf7d4"] },
];

export default function MagicHandsOverlay({ handStreamRef }) {
  const canvasRef = useRef(null);
  const [paletteId, setPaletteId] = useState("aurora");
  const [stats, setStats] = useState({ bursts: 0, energy: 0 });
  const paletteRef = useRef(PALETTES[0]);
  const burstCountRef = useRef(0);

  useEffect(() => {
    paletteRef.current = PALETTES.find((p) => p.id === paletteId) ?? PALETTES[0];
  }, [paletteId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    let rafId = 0;
    let width = 1;
    let height = 1;
    let lastTime = performance.now();
    let hudTimer = 0;

    const particles = [];
    const rings = [];
    const trails = [[], []];
    const pointer = { active: false, x: 0, y: 0, down: false };
    let lastGestureKey = "";
    let lastEnergy = 0;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth || window.innerWidth;
      height = canvas.clientHeight || window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function spawnBurst(x, y, count = 20, ringColor) {
      const colors = paletteRef.current.colors;
      const cap = reducedMotion ? Math.min(count, 6) : count;
      for (let i = 0; i < cap; i += 1) {
        const angle = (i / cap) * Math.PI * 2 + Math.random() * 0.4;
        const speed = 75 + Math.random() * 190;
        particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          radius: 2.5 + Math.random() * 4.5,
          life: 0,
          maxLife: 0.55 + Math.random() * 0.55,
          color: colors[i % colors.length],
        });
      }
      rings.push({
        x,
        y,
        r: 12,
        maxR: reducedMotion ? 90 : 185,
        life: 0,
        maxLife: 0.72,
        color: ringColor || colors[0],
      });
      burstCountRef.current += 1;
      playChime(392 + Math.random() * 180);
    }

    function emitTrailPoint(trailIdx, x, y, boost = false) {
      const trail = trails[trailIdx];
      trail.push({ x, y, life: 0, boost });
      if (trail.length > 28) trail.shift();

      const colors = paletteRef.current.colors;
      const spawnCount = reducedMotion ? 1 : boost ? 3 : 2;
      for (let i = 0; i < spawnCount; i += 1) {
        particles.push({
          x: x + (Math.random() - 0.5) * 10,
          y: y + (Math.random() - 0.5) * 10,
          vx: (Math.random() - 0.5) * (boost ? 120 : 52),
          vy: -20 + (Math.random() - 0.5) * (boost ? 110 : 52),
          radius: (boost ? 4.4 : 2.8) + Math.random() * 2.2,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.45,
          color: colors[(i + trailIdx) % colors.length],
        });
      }
      lastEnergy = Math.min(100, lastEnergy + (boost ? 6 : 1.5));
    }

    const onPointerDown = (event) => {
      const rect = canvas.getBoundingClientRect();
      pointer.active = true;
      pointer.down = true;
      pointer.x = event.clientX - rect.left;
      pointer.y = event.clientY - rect.top;
      spawnBurst(pointer.x, pointer.y, 24);
    };
    const onPointerMove = (event) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = event.clientX - rect.left;
      pointer.y = event.clientY - rect.top;
      if (pointer.active || event.pointerType === "mouse") {
        pointer.active = true;
        emitTrailPoint(0, pointer.x, pointer.y, pointer.down);
      }
    };
    const onPointerUp = () => {
      pointer.down = false;
    };
    const onPointerLeave = () => {
      pointer.active = false;
      pointer.down = false;
    };

    resize();
    window.addEventListener("resize", resize);
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointerleave", onPointerLeave);

    function frame(now) {
      rafId = requestAnimationFrame(frame);
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      // Consume live MediaPipe hands when active
      const stream = handStreamRef?.current;
      if (stream?.primary?.visible) {
        const px = stream.primary.x * width;
        const py = stream.primary.y * height;
        const gesture = stream.primary.gesture || "cursor";
        emitTrailPoint(0, px, py, gesture === "pinch" || gesture === "open-palm");

        const gKey = `${gesture}-${stream.gestureSeq || 0}`;
        if (gKey !== lastGestureKey) {
          lastGestureKey = gKey;
          if (gesture === "pinch" || gesture === "swipe-left" || gesture === "swipe-right" || gesture === "open-palm") {
            spawnBurst(px, py, 22);
          }
        }
      }
      if (stream?.secondary?.visible) {
        const sx = stream.secondary.x * width;
        const sy = stream.secondary.y * height;
        emitTrailPoint(1, sx, sy, true);
        if (stream.primary?.visible) {
          const px = stream.primary.x * width;
          const py = stream.primary.y * height;
          const grad = ctx.createLinearGradient(px, py, sx, sy);
          grad.addColorStop(0, paletteRef.current.colors[0]);
          grad.addColorStop(1, paletteRef.current.colors[1]);
          ctx.save();
          ctx.strokeStyle = grad;
          ctx.lineWidth = 3;
          ctx.globalAlpha = 0.65;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(sx, sy);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Draw luminous ribbons
      const colors = paletteRef.current.colors;
      trails.forEach((trail, idx) => {
        for (let i = trail.length - 1; i >= 0; i -= 1) {
          trail[i].life += dt;
          if (trail[i].life > 0.65) trail.splice(i, 1);
        }
        if (trail.length > 1) {
          for (let i = 1; i < trail.length; i += 1) {
            const a = trail[i - 1];
            const b = trail[i];
            const alpha = Math.max(0, 1 - b.life / 0.65);
            ctx.save();
            ctx.strokeStyle = colors[idx % colors.length];
            ctx.globalAlpha = alpha * 0.72;
            ctx.lineWidth = (b.boost ? 9 : 5) * alpha;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
            ctx.restore();
          }
        }
      });

      // Draw shockwave rings
      for (let i = rings.length - 1; i >= 0; i -= 1) {
        const ring = rings[i];
        ring.life += dt;
        const p = ring.life / ring.maxLife;
        if (p >= 1) {
          rings.splice(i, 1);
          continue;
        }
        const eased = 1 - (1 - p) * (1 - p);
        ctx.save();
        ctx.strokeStyle = ring.color;
        ctx.globalAlpha = (1 - p) * 0.85;
        ctx.lineWidth = 4 * (1 - p) + 1;
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.r + (ring.maxR - ring.r) * eased, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Draw particles
      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const pt = particles[i];
        pt.life += dt;
        if (pt.life >= pt.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= 0.96;
        pt.vy *= 0.96;
        const alpha = 1 - pt.life / pt.maxLife;
        ctx.save();
        ctx.fillStyle = pt.color;
        ctx.globalAlpha = alpha * 0.92;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.radius * (0.45 + alpha * 0.55), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      lastEnergy = Math.max(0, lastEnergy - dt * 16);
      hudTimer += dt;
      if (hudTimer >= 0.25) {
        hudTimer = 0;
        setStats({
          bursts: burstCountRef.current,
          energy: Math.round(lastEnergy),
        });
      }
    }

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointerleave", onPointerLeave);
    };
  }, [handStreamRef]);

  return (
    <div className="gesture-stage-overlay" aria-label="Magic Hands interactive canvas">
      <canvas ref={canvasRef} className="gesture-stage-canvas" />
      <div className="gesture-mini-hud">
        <div className="gesture-mini-metrics">
          <span>
            <small>Bursts</small> <strong>{stats.bursts}</strong>
          </span>
          <span>
            <small>Energy</small> <strong>{stats.energy}%</strong>
          </span>
        </div>
        <div className="gesture-palette-row" role="group" aria-label="Spark palette">
          {PALETTES.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`gesture-palette-chip ${paletteId === p.id ? "is-active" : ""}`}
              style={{ "--chip-color": p.colors[0] }}
              onClick={() => {
                playSelect();
                setPaletteId(p.id);
              }}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

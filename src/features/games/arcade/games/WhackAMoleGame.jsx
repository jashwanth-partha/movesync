import { useCallback, useEffect, useRef, useState } from "react";
import { progressStore } from "../../../../shared/progress/progressStore.mjs";
import {
  playBounce,
  playCelebration,
  playLantern,
  playSelect,
} from "../../../../shared/audio/soundEngine";

const ROUND_SECONDS = 30;

function MoleSvg({ kind }) {
  const isGolden = kind === "gold";
  const isDecoy = kind === "decoy";
  return (
    <svg viewBox="0 0 80 80" className="mole-svg" aria-hidden="true">
      {isGolden ? (
        <polygon
          points="40,6 44,16 55,16 46,23 49,33 40,26 31,33 34,23 25,16 36,16"
          fill="#f2c879"
        />
      ) : null}
      <path
        d="M16 74 C16 32 64 32 64 74 Z"
        fill={isGolden ? "#e2b24e" : isDecoy ? "#6e7b8a" : "#b88255"}
      />
      <ellipse cx="40" cy="54" rx="14" ry="10" fill={isGolden ? "#f9df9d" : isDecoy ? "#98a7b8" : "#dfc0a0"} />
      {isDecoy ? (
        <>
          <line x1="27" y1="44" x2="35" y2="44" stroke="#24303e" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="45" y1="44" x2="53" y2="44" stroke="#24303e" strokeWidth="3.5" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="32" cy="43" r="3.4" fill="#23180f" />
          <circle cx="48" cy="43" r="3.4" fill="#23180f" />
        </>
      )}
      <ellipse cx="40" cy="52" rx="5.5" ry="3.8" fill={isGolden ? "#cf6f4a" : "#e898a8"} />
    </svg>
  );
}

export default function WhackAMoleGame({ restartSignal }) {
  const [phase, setPhase] = useState("ready"); // "ready" | "playing" | "over"
  const [timeLeft, setTimeLeft] = useState(ROUND_SECONDS);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [hits, setHits] = useState(0);
  const [active, setActive] = useState(null); // { index, kind, hit }
  const timerRef = useRef(null);
  const spawnRef = useRef(null);
  const activeRef = useRef(null);
  const timeLeftRef = useRef(ROUND_SECONDS);
  const scoreRef = useRef(0);

  const stopLoops = useCallback(() => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (spawnRef.current) {
      window.clearTimeout(spawnRef.current);
      spawnRef.current = null;
    }
  }, []);

  useEffect(() => stopLoops, [stopLoops]);

  const scheduleNextPop = useCallback(() => {
    if (timeLeftRef.current <= 0) return;
    const elapsed = ROUND_SECONDS - timeLeftRef.current;
    const speedFactor = Math.min(1, elapsed / ROUND_SECONDS);
    const delay = Math.max(460, Math.round(920 - speedFactor * 410));

    const prevIdx = activeRef.current?.index ?? -1;
    let index = Math.floor(Math.random() * 9);
    if (index === prevIdx) index = (index + 1) % 9;

    const r = Math.random();
    const kind = r < 0.18 ? "gold" : r < 0.34 ? "decoy" : "normal";
    const next = { index, kind, hit: false };
    activeRef.current = next;
    setActive(next);

    spawnRef.current = window.setTimeout(() => {
      if (timeLeftRef.current > 0) scheduleNextPop();
    }, delay);
  }, []);

  const startRound = useCallback(() => {
    stopLoops();
    timeLeftRef.current = ROUND_SECONDS;
    scoreRef.current = 0;
    setPhase("playing");
    setTimeLeft(ROUND_SECONDS);
    setScore(0);
    setCombo(0);
    setHits(0);
    setActive(null);
    activeRef.current = null;
    progressStore.dispatch({ type: "game:started", gameId: "whack-a-mole" });

    scheduleNextPop();

    timerRef.current = window.setInterval(() => {
      timeLeftRef.current -= 1;
      setTimeLeft(timeLeftRef.current);
      if (timeLeftRef.current <= 0) {
        stopLoops();
        setPhase("over");
        setActive(null);
        playCelebration();
        progressStore.dispatch({
          type: "game:completed",
          gameId: "whack-a-mole",
          score: scoreRef.current,
        });
      }
    }, 1000);
  }, [scheduleNextPop, stopLoops]);

  useEffect(() => {
    if (restartSignal > 0) {
      stopLoops();
      setPhase("ready");
      setTimeLeft(ROUND_SECONDS);
      setScore(0);
      setCombo(0);
      setHits(0);
      setActive(null);
    }
  }, [restartSignal, stopLoops]);

  const whackBurrow = useCallback(
    (index) => {
      if (phase !== "playing") return;
      const cur = activeRef.current;
      if (!cur || cur.index !== index || cur.hit) {
        setCombo(0);
        return;
      }

      const nextActive = { ...cur, hit: true };
      activeRef.current = nextActive;
      setActive(nextActive);

      if (cur.kind === "decoy") {
        scoreRef.current = Math.max(0, scoreRef.current - 1);
        setScore(scoreRef.current);
        setCombo(0);
        playBounce();
      } else {
        const gain = cur.kind === "gold" ? 3 : 1;
        scoreRef.current += gain;
        setScore(scoreRef.current);
        setHits((h) => h + 1);
        setCombo((c) => c + 1);
        playLantern(gain === 3 ? 5 : 2);
        progressStore.dispatch({
          type: "score:changed",
          gameId: "whack-a-mole",
          score: scoreRef.current,
        });
      }
    },
    [phase],
  );

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key >= "1" && event.key <= "9") {
        whackBurrow(Number(event.key) - 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [whackBurrow]);

  return (
    <div className="mole-shell">
      <div className="arcade-hud-strip">
        <div>
          <span>Time</span>
          <strong>{timeLeft}s</strong>
        </div>
        <div>
          <span>Score</span>
          <strong>{score}</strong>
        </div>
        <div>
          <span>Streak</span>
          <strong>{combo}</strong>
        </div>
        <button
          type="button"
          className="universe-btn universe-btn--primary"
          onClick={() => {
            playSelect();
            startRound();
          }}
        >
          {phase === "playing" ? "Restart" : phase === "over" ? "Play again" : "Start 30s"}
        </button>
      </div>

      <p className="arcade-status-line" role="status" aria-live="polite">
        {phase === "ready"
          ? "Tap moles (+1), golden crowned moles (+3), and skip sleepy decoys (-1)."
          : phase === "over"
            ? `Time! You scored ${score} points with ${hits} hits.`
            : "Quick — tap burrows or press number keys 1–9!"}
      </p>

      <div className="mole-grid" role="group" aria-label="Mole burrows">
        {Array.from({ length: 9 }, (_, index) => {
          const isUp = phase === "playing" && active?.index === index && !active?.hit;
          const kind = isUp ? active.kind : "normal";
          const isHit = phase === "playing" && active?.index === index && active?.hit;
          return (
            <button
              key={index}
              type="button"
              className={`mole-hole ${isUp ? `is-up is-${kind}` : ""} ${isHit ? "is-hit" : ""}`}
              aria-label={`Burrow ${index + 1}${isUp ? `, ${kind} mole peeking` : ""}`}
              onClick={() => whackBurrow(index)}
            >
              <span className="mole-key-hint" aria-hidden="true">
                {index + 1}
              </span>
              <span className="mole-pop">
                <MoleSvg kind={kind} />
              </span>
              <span className="mole-rim" aria-hidden="true" />
            </button>
          );
        })}
      </div>
    </div>
  );
}

import { useCallback, useEffect, useRef, useState } from "react";
import { progressStore } from "../../../../shared/progress/progressStore.mjs";
import {
  isSoundEnabled,
  playBounce,
  playCelebration,
  playSelect,
} from "../../../../shared/audio/soundEngine";

const PADS = [
  { id: 0, label: "Emerald", keyHint: "W / ↑", freq: 329.63, color: "#4fc79c" },
  { id: 1, label: "Coral", keyHint: "D / →", freq: 392.0, color: "#eb7584" },
  { id: 2, label: "Amber", keyHint: "A / ←", freq: 261.63, color: "#f2c879" },
  { id: 3, label: "Sky", keyHint: "S / ↓", freq: 440.0, color: "#78b4eb" },
];

export default function SimonSaysGame({ restartSignal }) {
  const [phase, setPhase] = useState("ready"); // "ready" | "showing" | "input" | "over"
  const [sequence, setSequence] = useState([]);
  const [stepIndex, setStepIndex] = useState(0);
  const [litPad, setLitPad] = useState(null);
  const [round, setRound] = useState(0);
  const [message, setMessage] = useState("Press Start to watch and echo the chime pattern.");
  const timersRef = useRef([]);
  const audioCtxRef = useRef(null);

  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => clearAllTimers, [clearAllTimers]);

  const schedule = useCallback((fn, ms) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
  }, []);

  const playPadTone = useCallback((freq, durationMs = 320) => {
    if (!isSoundEnabled()) return;
    const Ctor = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Ctor) return;
    try {
      if (!audioCtxRef.current) audioCtxRef.current = new Ctor();
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.08, ctx.currentTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + durationMs / 1000);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + durationMs / 1000 + 0.04);
    } catch {
      // Never interrupt visual sequence on audio failure.
    }
  }, []);

  const playSequence = useCallback(
    (seq) => {
      clearAllTimers();
      setPhase("showing");
      setStepIndex(0);
      setMessage(`Round ${seq.length} — watch closely...`);
      const stepMs = Math.max(360, 620 - seq.length * 22);

      seq.forEach((padId, idx) => {
        schedule(() => {
          setLitPad(padId);
          playPadTone(PADS[padId].freq, Math.round(stepMs * 0.72));
        }, idx * stepMs + 220);
        schedule(() => {
          setLitPad(null);
        }, idx * stepMs + 220 + Math.round(stepMs * 0.65));
      });

      schedule(() => {
        setLitPad(null);
        setPhase("input");
        setMessage(`Your turn — repeat all ${seq.length} chimes.`);
      }, seq.length * stepMs + 340);
    },
    [clearAllTimers, playPadTone, schedule],
  );

  const startNewGame = useCallback(() => {
    clearAllTimers();
    const first = Math.floor(Math.random() * 4);
    const seq = [first];
    setSequence(seq);
    setRound(1);
    setStepIndex(0);
    progressStore.dispatch({ type: "game:started", gameId: "simon-says" });
    playSequence(seq);
  }, [clearAllTimers, playSequence]);

  useEffect(() => {
    if (restartSignal > 0) {
      clearAllTimers();
      setPhase("ready");
      setSequence([]);
      setRound(0);
      setStepIndex(0);
      setLitPad(null);
      setMessage("Press Start to watch and echo the chime pattern.");
    }
  }, [restartSignal, clearAllTimers]);

  const handlePadPress = useCallback(
    (padId) => {
      if (phase !== "input") return;
      setLitPad(padId);
      playPadTone(PADS[padId].freq, 220);
      schedule(() => setLitPad((cur) => (cur === padId ? null : cur)), 180);

      if (padId !== sequence[stepIndex]) {
        clearAllTimers();
        const clearedRounds = Math.max(0, round - 1);
        setPhase("over");
        setLitPad(null);
        setMessage(`Oops! Expected ${PADS[sequence[stepIndex]].label}. You cleared ${clearedRounds} round${clearedRounds === 1 ? "" : "s"}.`);
        playBounce();
        progressStore.dispatch({
          type: "game:completed",
          gameId: "simon-says",
          score: clearedRounds,
        });
        return;
      }

      if (stepIndex + 1 === sequence.length) {
        const cleared = sequence.length;
        progressStore.dispatch({
          type: "score:changed",
          gameId: "simon-says",
          score: cleared,
        });
        playCelebration();
        const nextSeq = [...sequence, Math.floor(Math.random() * 4)];
        setSequence(nextSeq);
        setRound(nextSeq.length);
        setPhase("showing");
        setMessage(`Clean echo! Starting round ${nextSeq.length}...`);
        schedule(() => playSequence(nextSeq), 620);
      } else {
        setStepIndex((idx) => idx + 1);
      }
    },
    [clearAllTimers, phase, playPadTone, playSequence, round, schedule, sequence, stepIndex],
  );

  useEffect(() => {
    const onKeyDown = (event) => {
      const k = event.key.toLowerCase();
      if (k === "arrowup" || k === "w") {
        event.preventDefault();
        handlePadPress(0);
      } else if (k === "arrowright" || k === "d") {
        event.preventDefault();
        handlePadPress(1);
      } else if (k === "arrowleft" || k === "a") {
        event.preventDefault();
        handlePadPress(2);
      } else if (k === "arrowdown" || k === "s") {
        event.preventDefault();
        handlePadPress(3);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handlePadPress]);

  return (
    <div className="simon-shell">
      <div className="arcade-hud-strip">
        <div>
          <span>Round</span>
          <strong>{round}</strong>
        </div>
        <div>
          <span>Progress</span>
          <strong>
            {phase === "input" ? `${stepIndex}/${sequence.length}` : "—"}
          </strong>
        </div>
        <button
          type="button"
          className="universe-btn universe-btn--primary"
          onClick={() => {
            playSelect();
            startNewGame();
          }}
        >
          {phase === "ready" ? "Start" : phase === "over" ? "Try again" : "Restart"}
        </button>
      </div>

      <p className="arcade-status-line" role="status" aria-live="polite">
        {message}
      </p>

      <div className="simon-ring" role="group" aria-label="Simon Says tone pads">
        {PADS.map((pad) => {
          const isLit = litPad === pad.id;
          return (
            <button
              key={pad.id}
              type="button"
              className={`simon-pad simon-pad--${pad.id} ${isLit ? "is-lit" : ""}`}
              style={{ "--pad-color": pad.color }}
              disabled={phase !== "input"}
              aria-label={`${pad.label} chime pad (${pad.keyHint})`}
              onClick={() => handlePadPress(pad.id)}
            >
              <strong>{pad.label}</strong>
              <span>{pad.keyHint}</span>
            </button>
          );
        })}
        <div className="simon-hub" aria-hidden="true">
          <span>{phase === "showing" ? "WATCH" : phase === "input" ? "ECHO" : phase === "over" ? "END" : "READY"}</span>
          <strong>{round}</strong>
        </div>
      </div>
    </div>
  );
}

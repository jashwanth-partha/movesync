import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  applyLudoMove,
  createInitialLudoTokens,
  getLudoLegalTokens,
  getLudoTokenCoords,
  getLudoTrackIndex,
  LUDO_HOUSES,
  LUDO_SAFE_INDICES,
  LUDO_TRACK,
} from "../arcadeLogic.mjs";
import { progressStore } from "../../../../shared/progress/progressStore.mjs";
import {
  playBounce,
  playCelebration,
  playChime,
  playSelect,
} from "../../../../shared/audio/soundEngine";

const GAME_ID = "ludo-kingdom";
const BOARD_SIZE = 15;

// Pip positions on a 3x3 face grid
const DICE_PIPS = {
  1: [[1, 1]],
  2: [[0, 0], [2, 2]],
  3: [[0, 0], [1, 1], [2, 2]],
  4: [[0, 0], [0, 2], [2, 0], [2, 2]],
  5: [[0, 0], [0, 2], [1, 1], [2, 0], [2, 2]],
  6: [[0, 0], [0, 2], [1, 0], [1, 2], [2, 0], [2, 2]],
};

function DiceFace({ value, rolling, accent }) {
  const pips = DICE_PIPS[value] ?? DICE_PIPS[1];
  return (
    <span
      className={`ludo-dice-face${rolling ? " is-rolling" : ""}`}
      style={{ "--dice-accent": accent }}
      aria-hidden="true"
    >
      {pips.map(([r, c]) => (
        <i
          key={`${r}-${c}`}
          className="ludo-pip"
          style={{ gridRow: r + 1, gridColumn: c + 1 }}
        />
      ))}
    </span>
  );
}

// Determine square cell visual styling for the 15x15 cross board
function getCellMeta(row, col) {
  // Home yards (6x6 corners)
  if (row <= 5 && col <= 5) return { kind: "yard", house: 0 };
  if (row <= 5 && col >= 9) return { kind: "yard", house: 1 };
  if (row >= 9 && col >= 9) return { kind: "yard", house: 2 };
  if (row >= 9 && col <= 5) return { kind: "yard", house: 3 };
  // Center crown finish triangle area (3x3)
  if (row >= 6 && row <= 8 && col >= 6 && col <= 8) return { kind: "center" };

  // Home lanes
  for (const h of LUDO_HOUSES) {
    if (h.homeLane.some(([lr, lc]) => lr === row && lc === col)) {
      return { kind: "lane", house: h.id };
    }
  }

  // Outer loop track
  const trackIdx = LUDO_TRACK.findIndex(([tr, tc]) => tr === row && tc === col);
  if (trackIdx >= 0) {
    const startHouse = LUDO_HOUSES.find((h) => h.startTrack === trackIdx);
    const isSafe = LUDO_SAFE_INDICES.has(trackIdx);
    return {
      kind: "track",
      trackIdx,
      isSafe,
      startHouse: startHouse ? startHouse.id : null,
    };
  }
  return { kind: "empty" };
}

function easeOutCubic(t) {
  return 1 - (1 - t) ** 3;
}

function chooseBotToken(tokens, playerIndex, dice, legal) {
  if (legal.length === 1) return legal[0];
  let bestToken = legal[0];
  let bestScore = -999;
  for (const tokenIdx of legal) {
    const current = tokens[playerIndex][tokenIdx];
    const outcome = applyLudoMove(tokens, playerIndex, tokenIdx, dice);
    let score = 0;
    if (outcome.finishedNow) score += 120;
    if (outcome.captured) score += 95;
    if (current === -1 && dice === 6) score += 70;
    const nextPos = current === -1 ? 0 : current + dice;
    if (nextPos >= 0 && nextPos <= 50) {
      const landed = getLudoTrackIndex(playerIndex, nextPos);
      if (LUDO_SAFE_INDICES.has(landed)) score += 32;
    }
    if (nextPos >= 51) score += 45;
    score += nextPos * 0.6;
    if (score > bestScore) {
      bestScore = score;
      bestToken = tokenIdx;
    }
  }
  return bestToken;
}

const BOARD_CELLS = [];
for (let r = 0; r < BOARD_SIZE; r += 1) {
  for (let c = 0; c < BOARD_SIZE; c += 1) {
    BOARD_CELLS.push({ r, c, meta: getCellMeta(r, c) });
  }
}

function coordPercent(cellIdx) {
  return ((cellIdx + 0.5) / BOARD_SIZE) * 100;
}

export default function LudoKingdomGame({ restartSignal = 0 }) {
  const [mode, setMode] = useState("bots"); // "bots" (1P vs 3 bots) | "local" (4P pass & play)
  const [tokens, setTokens] = useState(createInitialLudoTokens);
  const [turn, setTurn] = useState(0);
  const [dice, setDice] = useState(1);
  const [displayDice, setDisplayDice] = useState(1);
  const [phase, setPhase] = useState("roll"); // "roll" | "rolling" | "choose" | "animating" | "won"
  const [winner, setWinner] = useState(null);
  const [legalTokens, setLegalTokens] = useState([]);
  const [statusMsg, setStatusMsg] = useState("Emerald's turn — roll the die to begin!");
  const [shakingKey, setShakingKey] = useState(null);
  const [burstPos, setBurstPos] = useState(null); // { r, c, color, id }
  const [finishedCounts, setFinishedCounts] = useState([0, 0, 0, 0]);
  const [turnCount, setTurnCount] = useState(0);

  // Delta-time driven animated overlay coordinates for moving/captured tokens
  const [animSprites, setAnimSprites] = useState([]);
  const [hiddenTokens, setHiddenTokens] = useState(() => new Set());

  const rafRef = useRef(0);
  const timerRef = useRef(0);
  const mountedRef = useRef(true);
  const busyRef = useRef(false);
  const tokensRef = useRef(tokens);
  tokensRef.current = tokens;
  const turnRef = useRef(turn);
  turnRef.current = turn;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const modeRef = useRef(mode);
  modeRef.current = mode;

  const isBotTurn = useCallback(
    (playerIdx) => modeRef.current === "bots" && playerIdx !== 0,
    [],
  );

  const stopAnimations = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    clearTimeout(timerRef.current);
    rafRef.current = 0;
    timerRef.current = 0;
    busyRef.current = false;
  }, []);

  const resetGame = useCallback(
    (nextMode = modeRef.current) => {
      stopAnimations();
      const fresh = createInitialLudoTokens();
      setMode(nextMode);
      setTokens(fresh);
      setTurn(0);
      setDice(1);
      setDisplayDice(1);
      setPhase("roll");
      setWinner(null);
      setLegalTokens([]);
      setAnimSprites([]);
      setHiddenTokens(new Set());
      setBurstPos(null);
      setFinishedCounts([0, 0, 0, 0]);
      setTurnCount(0);
      setStatusMsg(
        nextMode === "bots"
          ? "Emerald (You) vs 3 Bots — roll the die!"
          : "Emerald's turn — roll the die to begin!",
      );
      progressStore.dispatch({ type: "game:started", gameId: GAME_ID });
    },
    [stopAnimations],
  );

  useEffect(() => {
    mountedRef.current = true;
    progressStore.dispatch({ type: "game:started", gameId: GAME_ID });
    return () => {
      mountedRef.current = false;
      stopAnimations();
    };
  }, [stopAnimations]);

  useEffect(() => {
    if (restartSignal > 0) resetGame(modeRef.current);
  }, [restartSignal, resetGame]);

  const spawnBurst = useCallback((r, c, color) => {
    setBurstPos({ r, c, color, id: Date.now() + Math.random() });
    clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      if (mountedRef.current) setBurstPos(null);
    }, 560);
  }, []);

  // Animate a token hopping step-by-step along the real path, plus smooth capture arc
  const executeMove = useCallback(
    (playerIdx, tokenIdx, rollValue) => {
      if (busyRef.current || phaseRef.current === "won") return;
      busyRef.current = true;
      setPhase("animating");
      setLegalTokens([]);

      const currentTokens = tokensRef.current;
      const startProgress = currentTokens[playerIdx][tokenIdx];
      const result = applyLudoMove(currentTokens, playerIdx, tokenIdx, rollValue);
      const targetProgress = result.tokens[playerIdx][tokenIdx];

      // Build ordered waypoint list along every single board square
      const waypoints = [];
      if (startProgress === -1) {
        waypoints.push(getLudoTokenCoords(playerIdx, tokenIdx, -1));
        waypoints.push(getLudoTokenCoords(playerIdx, tokenIdx, 0));
      } else {
        for (let p = startProgress; p <= targetProgress; p += 1) {
          waypoints.push(getLudoTokenCoords(playerIdx, tokenIdx, p));
        }
      }

      // Detect which opponent tokens got captured for smooth parabolic return
      const capturedList = [];
      if (result.captured) {
        for (let p = 0; p < 4; p += 1) {
          if (p === playerIdx) continue;
          for (let t = 0; t < 4; t += 1) {
            if (currentTokens[p][t] !== -1 && result.tokens[p][t] === -1) {
              capturedList.push({
                player: p,
                token: t,
                from: getLudoTokenCoords(p, t, currentTokens[p][t]),
                to: getLudoTokenCoords(p, t, -1),
              });
            }
          }
        }
      }

      const hidden = new Set([`${playerIdx}-${tokenIdx}`]);
      capturedList.forEach((cap) => hidden.add(`${cap.player}-${cap.token}`));
      setHiddenTokens(hidden);

      const stepCount = Math.max(1, waypoints.length - 1);
      const stepDuration = startProgress === -1 ? 0.28 : 0.165;
      const totalHopTime = stepCount * stepDuration;
      const captureTime = capturedList.length > 0 ? 0.42 : 0;

      let hopElapsed = 0;
      let lastStepIdx = 0;
      let lastNow = performance.now();
      let captureElapsed = 0;
      let inCapturePhase = false;

      const animate = () => {
        if (!mountedRef.current) return;
        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
        lastNow = now;

        if (!inCapturePhase) {
          hopElapsed += dt;
          const clamped = Math.min(hopElapsed, totalHopTime);
          const floatIdx = clamped / stepDuration;
          const segIdx = Math.min(stepCount - 1, Math.floor(floatIdx));
          const segT = Math.min(1, floatIdx - segIdx);

          if (segIdx > lastStepIdx) {
            lastStepIdx = segIdx;
            playSelect();
          }

          const [r0, c0] = waypoints[segIdx];
          const [r1, c1] = waypoints[segIdx + 1];
          const smoothT = easeOutCubic(segT);
          const curR = r0 + (r1 - r0) * smoothT;
          const curC = c0 + (c1 - c0) * smoothT;
          const hopArc = Math.sin(segT * Math.PI); // 0 -> 1 -> 0

          setAnimSprites([
            {
              key: `${playerIdx}-${tokenIdx}`,
              player: playerIdx,
              token: tokenIdx,
              r: curR,
              c: curC,
              lift: hopArc,
              scale: 1 + hopArc * 0.26,
            },
          ]);

          if (hopElapsed >= totalHopTime) {
            const [endR, endC] = waypoints[waypoints.length - 1];
            if (result.captured) {
              playBounce();
              spawnBurst(endR, endC, "#f4c87a");
              inCapturePhase = true;
            } else if (result.finishedNow) {
              playChime(3);
              spawnBurst(endR, endC, LUDO_HOUSES[playerIdx].color);
            } else {
              playSelect();
            }

            if (!inCapturePhase) {
              finishMoveState(result, playerIdx, rollValue);
              return;
            }
          }
          rafRef.current = requestAnimationFrame(animate);
        } else {
          // Smooth parabolic bounce-back of captured opponent tokens to yard
          captureElapsed += dt;
          const t = Math.min(1, captureElapsed / captureTime);
          const eT = easeOutCubic(t);
          const arc = Math.sin(t * Math.PI);

          const [endR, endC] = waypoints[waypoints.length - 1];
          const sprites = [
            {
              key: `${playerIdx}-${tokenIdx}`,
              player: playerIdx,
              token: tokenIdx,
              r: endR,
              c: endC,
              lift: 0,
              scale: 1,
            },
          ];
          capturedList.forEach((cap) => {
            sprites.push({
              key: `${cap.player}-${cap.token}`,
              player: cap.player,
              token: cap.token,
              r: cap.from[0] + (cap.to[0] - cap.from[0]) * eT,
              c: cap.from[1] + (cap.to[1] - cap.from[1]) * eT,
              lift: arc * 1.4,
              scale: 1 + arc * 0.18 - t * 0.08,
            });
          });
          setAnimSprites(sprites);

          if (captureElapsed >= captureTime) {
            finishMoveState(result, playerIdx, rollValue);
            return;
          }
          rafRef.current = requestAnimationFrame(animate);
        }
      };

      const finishMoveState = (res, pIdx, rollVal) => {
        setTokens(res.tokens);
        setAnimSprites([]);
        setHiddenTokens(new Set());
        setFinishedCounts(
          res.tokens.map((arr) => arr.filter((p) => p === 56).length),
        );
        setTurnCount((n) => n + 1);
        busyRef.current = false;

        if (res.won) {
          setWinner(pIdx);
          setPhase("won");
          setStatusMsg(`${LUDO_HOUSES[pIdx].name} claims the Crown!`);
          playCelebration();
          progressStore.dispatch({
            type: "game:finished",
            gameId: GAME_ID,
            score: pIdx === 0 ? 100 : 25,
            completed: pIdx === 0,
          });
          return;
        }

        const nextTurn = res.extraTurn ? pIdx : (pIdx + 1) % 4;
        setTurn(nextTurn);
        setPhase("roll");
        const houseName = LUDO_HOUSES[nextTurn].name;
        if (res.captured) {
          setStatusMsg(`Captured! ${houseName} earns a bonus roll.`);
        } else if (res.finishedNow) {
          setStatusMsg(`Home! ${houseName} earns a bonus roll.`);
        } else if (rollVal === 6) {
          setStatusMsg(`Rolled 6! ${houseName} rolls again.`);
        } else {
          setStatusMsg(`${houseName}'s turn — roll the die.`);
        }
      };

      rafRef.current = requestAnimationFrame(animate);
    },
    [spawnBurst],
  );

  const rollDice = useCallback(() => {
    if (busyRef.current || phaseRef.current !== "roll") return;
    busyRef.current = true;
    setPhase("rolling");
    setLegalTokens([]);
    playSelect();

    const finalRoll = Math.floor(Math.random() * 6) + 1;
    const rollDuration = 0.56;
    let elapsed = 0;
    let lastSwap = 0;
    let lastNow = performance.now();

    const tumble = () => {
      if (!mountedRef.current) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      elapsed += dt;

      if (elapsed - lastSwap > 0.065) {
        lastSwap = elapsed;
        setDisplayDice(Math.floor(Math.random() * 6) + 1);
      }

      if (elapsed >= rollDuration) {
        setDisplayDice(finalRoll);
        setDice(finalRoll);
        const activePlayer = turnRef.current;
        const legal = getLudoLegalTokens(tokensRef.current, activePlayer, finalRoll);
        busyRef.current = false;

        if (legal.length === 0) {
          const nextPlayer = (activePlayer + 1) % 4;
          setStatusMsg(
            `${LUDO_HOUSES[activePlayer].name} rolled ${finalRoll} — no legal moves. Passing to ${LUDO_HOUSES[nextPlayer].name}.`,
          );
          setPhase("animating");
          busyRef.current = true;
          timerRef.current = window.setTimeout(() => {
            if (!mountedRef.current) return;
            busyRef.current = false;
            setTurn(nextPlayer);
            setPhase("roll");
            setStatusMsg(`${LUDO_HOUSES[nextPlayer].name}'s turn — roll the die.`);
          }, 680);
          return;
        }

        // Bot auto-move after short beat
        if (isBotTurn(activePlayer)) {
          const choice = chooseBotToken(tokensRef.current, activePlayer, finalRoll, legal);
          setStatusMsg(`${LUDO_HOUSES[activePlayer].name} rolled ${finalRoll}.`);
          setPhase("animating");
          busyRef.current = true;
          timerRef.current = window.setTimeout(() => {
            if (!mountedRef.current) return;
            busyRef.current = false;
            executeMove(activePlayer, choice, finalRoll);
          }, 360);
          return;
        }

        // If human has only 1 legal move, still highlight it clearly (or let them click/auto-tap!)
        setLegalTokens(legal);
        setPhase("choose");
        setStatusMsg(
          `${LUDO_HOUSES[activePlayer].name} rolled ${finalRoll} — choose a highlighted token!`,
        );
        return;
      }

      rafRef.current = requestAnimationFrame(tumble);
    };

    rafRef.current = requestAnimationFrame(tumble);
  }, [executeMove, isBotTurn]);

  // Automatically trigger Bot roll when it's a bot's turn
  useEffect(() => {
    if (phase !== "roll" || winner !== null || !isBotTurn(turn)) return undefined;
    const t = window.setTimeout(() => {
      if (mountedRef.current && phaseRef.current === "roll") {
        rollDice();
      }
    }, 520);
    return () => clearTimeout(t);
  }, [phase, turn, winner, isBotTurn, rollDice]);

  const handleTokenClick = (playerIdx, tokenIdx) => {
    if (phase !== "choose" || busyRef.current) return;
    if (playerIdx !== turn || !legalTokens.includes(tokenIdx)) {
      const k = `${playerIdx}-${tokenIdx}`;
      setShakingKey(k);
      setTimeout(() => setShakingKey((prev) => (prev === k ? null : prev)), 320);
      return;
    }
    executeMove(playerIdx, tokenIdx, dice);
  };

  // Compute static visible token positions with graceful mini-cluster offsets for stacking
  const staticTokens = useMemo(() => {
    const groups = new Map();
    const list = [];
    for (let p = 0; p < 4; p += 1) {
      for (let t = 0; t < 4; t += 1) {
        const key = `${p}-${t}`;
        if (hiddenTokens.has(key)) continue;
        const [r, c] = getLudoTokenCoords(p, t, tokens[p][t]);
        const bucketKey = `${r},${c}`;
        if (!groups.has(bucketKey)) groups.set(bucketKey, []);
        const item = { key, player: p, token: t, r, c, progress: tokens[p][t] };
        groups.get(bucketKey).push(item);
        list.push(item);
      }
    }
    groups.forEach((arr) => {
      if (arr.length <= 1) {
        arr[0].ox = 0;
        arr[0].oy = 0;
        arr[0].clusterScale = 1;
      } else {
        arr.forEach((item, idx) => {
          const angle = (idx / arr.length) * Math.PI * 2;
          item.ox = Math.cos(angle) * 1.15;
          item.oy = Math.sin(angle) * 1.15;
          item.clusterScale = 0.78;
        });
      }
    });
    return list;
  }, [tokens, hiddenTokens]);

  const activeHouse = LUDO_HOUSES[turn];
  const humanTurn = !isBotTurn(turn);

  return (
    <div className="ludo-shell">
      {/* Top status & mode toggle bar */}
      <div className="arcade-hud-strip ludo-hud-bar">
        <div className="ludo-turn-indicator" style={{ "--turn-color": activeHouse.color }}>
          <span className="ludo-turn-swatch" aria-hidden="true" />
          <div>
            <span>{winner !== null ? "Winner" : "Active Turn"}</span>
            <strong>
              {winner !== null
                ? LUDO_HOUSES[winner].name
                : `${activeHouse.name}${mode === "bots" ? (turn === 0 ? " (You)" : " (Bot)") : ""}`}
            </strong>
          </div>
        </div>

        <div className="ludo-mode-switch" role="group" aria-label="Game mode">
          <button
            type="button"
            className={mode === "bots" ? "is-active" : ""}
            onClick={() => {
              playSelect();
              resetGame("bots");
            }}
          >
            1P vs Bots
          </button>
          <button
            type="button"
            className={mode === "local" ? "is-active" : ""}
            onClick={() => {
              playSelect();
              resetGame("local");
            }}
          >
            4P Local
          </button>
        </div>

        <button
          type="button"
          className="arcade-ghost-btn"
          onClick={() => {
            playSelect();
            resetGame(mode);
          }}
        >
          New Game
        </button>
      </div>

      {/* Main layout: square board + compact control rail */}
      <div className="ludo-arena">
        <div className="ludo-board-wrap">
          <div className="ludo-board" role="region" aria-label="Ludo Kingdom 15 by 15 board">
            {/* Base static grid cells */}
            {BOARD_CELLS.map(({ r, c, meta }) => {
              let className = "ludo-cell";
              let style = undefined;
              if (meta.kind === "yard") {
                className += ` ludo-yard-cell ludo-yard--${meta.house}`;
                style = { backgroundColor: LUDO_HOUSES[meta.house].soft };
              } else if (meta.kind === "lane") {
                className += " ludo-lane-cell";
                style = { backgroundColor: LUDO_HOUSES[meta.house].color };
              } else if (meta.kind === "track") {
                className += " ludo-track-cell";
                if (meta.startHouse !== null) {
                  style = { backgroundColor: LUDO_HOUSES[meta.startHouse].soft };
                  className += " is-start";
                }
              } else if (meta.kind === "center") {
                className += " ludo-center-cell";
              }
              return (
                <div key={`${r}-${c}`} className={className} style={style}>
                  {meta.isSafe && (
                    <span className="ludo-safe-star" aria-hidden="true">★</span>
                  )}
                </div>
              );
            })}

            {/* Four clean inner yard frames */}
            {LUDO_HOUSES.map((h) => {
              const positions = [
                { top: "5%", left: "5%" },
                { top: "5%", left: "65%" },
                { top: "65%", left: "65%" },
                { top: "65%", left: "5%" },
              ][h.id];
              return (
                <div
                  key={`yard-${h.id}`}
                  className="ludo-yard-plate"
                  style={{
                    ...positions,
                    borderColor: h.color,
                    opacity: turn === h.id && winner === null ? 1 : 0.86,
                  }}
                  aria-hidden="true"
                >
                  <span className="ludo-yard-label" style={{ color: h.color }}>
                    {h.name}
                  </span>
                </div>
              );
            })}

            {/* Center 4-color finish crown triangle */}
            <svg
              className="ludo-center-crown"
              viewBox="0 0 100 100"
              aria-hidden="true"
            >
              <polygon points="0,0 50,50 0,100" fill={LUDO_HOUSES[0].color} />
              <polygon points="0,0 100,0 50,50" fill={LUDO_HOUSES[1].color} />
              <polygon points="100,0 100,100 50,50" fill={LUDO_HOUSES[2].color} />
              <polygon points="0,100 100,100 50,50" fill={LUDO_HOUSES[3].color} />
              <circle cx="50" cy="50" r="14" fill="#fffdf6" />
              <polygon
                points="50,40 53,47 60,47 54.5,51.5 56.5,58.5 50,54 43.5,58.5 45.5,51.5 40,47 47,47"
                fill="#d99b26"
              />
            </svg>

            {/* Capture / Finish burst feedback */}
            {burstPos && (
              <span
                key={burstPos.id}
                className="ludo-burst-ring"
                style={{
                  left: `${coordPercent(burstPos.c)}%`,
                  top: `${coordPercent(burstPos.r)}%`,
                  "--burst-color": burstPos.color,
                }}
                aria-hidden="true"
              />
            )}

            {/* Static clickable tokens */}
            {staticTokens.map((item) => {
              const house = LUDO_HOUSES[item.player];
              const isLegal =
                phase === "choose" &&
                humanTurn &&
                item.player === turn &&
                legalTokens.includes(item.token);
              const isShaking = shakingKey === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  className={`ludo-token${isLegal ? " is-legal" : ""}${isShaking ? " is-shaking" : ""}${item.progress === 56 ? " is-finished" : ""}`}
                  style={{
                    left: `calc(${coordPercent(item.c)}% + ${item.ox}%)`,
                    top: `calc(${coordPercent(item.r)}% + ${item.oy}%)`,
                    "--token-color": house.color,
                    transform: `translate(-50%, -50%) scale(${item.clusterScale})`,
                  }}
                  aria-label={`${house.name} token ${item.token + 1}${isLegal ? " (movable)" : ""}`}
                  onClick={() => handleTokenClick(item.player, item.token)}
                >
                  <span className="ludo-token-cap">{item.progress === 56 ? "★" : ""}</span>
                </button>
              );
            })}

            {/* Delta-time animated hopping / bouncing sprites */}
            {animSprites.map((sp) => {
              const house = LUDO_HOUSES[sp.player];
              return (
                <div
                  key={`anim-${sp.key}`}
                  className="ludo-token ludo-token--moving"
                  style={{
                    left: `${coordPercent(sp.c)}%`,
                    top: `${coordPercent(sp.r)}%`,
                    "--token-color": house.color,
                    transform: `translate(-50%, calc(-50% - ${sp.lift * 16}px)) scale(${sp.scale})`,
                  }}
                  aria-hidden="true"
                >
                  <span className="ludo-token-cap" />
                </div>
              );
            })}
          </div>
        </div>

        {/* Compact side control rail */}
        <aside className="ludo-rail">
          <div className="ludo-dice-panel">
            <DiceFace
              value={displayDice}
              rolling={phase === "rolling"}
              accent={activeHouse.color}
            />
            <button
              type="button"
              className="universe-btn universe-btn--primary ludo-roll-btn"
              disabled={phase !== "roll" || !humanTurn || winner !== null}
              onClick={rollDice}
            >
              {phase === "rolling"
                ? "Rolling..."
                : phase === "choose"
                  ? "Pick token"
                  : phase === "animating"
                    ? "Moving..."
                    : !humanTurn
                      ? `${activeHouse.name}...`
                      : "Roll Die"}
            </button>
          </div>

          <p className="ludo-status" role="status" aria-live="polite">
            {statusMsg}
          </p>

          <div className="ludo-scoreboard" aria-label="House progress">
            {LUDO_HOUSES.map((h) => (
              <div
                key={h.id}
                className={`ludo-score-row${turn === h.id && winner === null ? " is-active" : ""}`}
                style={{ "--house-color": h.color }}
              >
                <span className="ludo-score-dot" aria-hidden="true" />
                <span className="ludo-score-name">
                  {h.name}
                  {mode === "bots" ? (h.id === 0 ? " (You)" : " (Bot)") : ""}
                </span>
                <strong className="ludo-score-val">{finishedCounts[h.id]}/4</strong>
              </div>
            ))}
          </div>

          <div className="ludo-rules-note">
            Roll 6 to enter · ★ squares are safe · Captures & finishes grant a bonus roll · Turn {turnCount}
          </div>

          {winner !== null && (
            <div className="ludo-win-banner" style={{ "--win-color": LUDO_HOUSES[winner].color }}>
              <strong>{LUDO_HOUSES[winner].name} wins!</strong>
              <button
                type="button"
                className="universe-btn universe-btn--primary"
                onClick={() => resetGame(mode)}
              >
                Play again
              </button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

// Modular input adapter for Portal Runner.
// Uses real pointer/mouse/touch and keyboard input now, while exposing a clean
// optional externalInputRef hook so live MediaPipe hand tracking can drive
// steering in VS Code without altering the 3D game simulation.

export function createPortalInputAdapter(externalInputRef = null) {
  const keys = new Set();
  let pointerActive = false;
  let pointerX = 0; // normalized -1..1
  let pointerY = 0; // normalized -1..1

  const setKey = (code, pressed) => {
    if (pressed) keys.add(code);
    else keys.delete(code);
  };

  const updatePointer = (normX, normY) => {
    pointerActive = true;
    pointerX = Math.max(-1, Math.min(1, normX));
    pointerY = Math.max(-1, Math.min(1, normY));
  };

  const releasePointer = () => {
    pointerActive = false;
  };

  const clear = () => {
    keys.clear();
    pointerActive = false;
  };

  const readInput = () => {
    // Future VS Code hand-tracking hook: only engages if real landmarks populate stream
    const hand = externalInputRef?.current;
    if (
      hand &&
      hand.active &&
      typeof hand.x === "number" &&
      typeof hand.y === "number"
    ) {
      return {
        source: "hand",
        targetX: Math.max(-1, Math.min(1, hand.x * 2 - 1)),
        targetY: Math.max(-1, Math.min(1, (1 - hand.y) * 2 - 1)),
        mode: "absolute",
      };
    }

    let dx = 0;
    let dy = 0;
    if (keys.has("ArrowLeft") || keys.has("KeyA")) dx -= 1;
    if (keys.has("ArrowRight") || keys.has("KeyD")) dx += 1;
    if (keys.has("ArrowDown") || keys.has("KeyS")) dy -= 1;
    if (keys.has("ArrowUp") || keys.has("KeyW")) dy += 1;

    if (dx !== 0 || dy !== 0) {
      return {
        source: "keyboard",
        dx,
        dy,
        mode: "delta",
      };
    }

    if (pointerActive) {
      return {
        source: "pointer",
        targetX: pointerX,
        targetY: pointerY,
        mode: "absolute",
      };
    }

    return {
      source: "idle",
      dx: 0,
      dy: 0,
      mode: "idle",
    };
  };

  return {
    setKey,
    updatePointer,
    releasePointer,
    clear,
    readInput,
  };
}

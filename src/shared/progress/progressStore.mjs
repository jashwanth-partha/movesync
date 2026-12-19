export const PROGRESS_EVENT_TYPES = Object.freeze([
  "game:started",
  "game:completed",
  "checkpoint:reached",
  "score:changed",
  "game:reset",
]);

const EMPTY_GAME_PROGRESS = Object.freeze({
  plays: 0,
  bestScore: 0,
  completed: false,
  checkpoints: Object.freeze([]),
});

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

export function validateEvent(event) {
  if (
    !event ||
    typeof event !== "object" ||
    !PROGRESS_EVENT_TYPES.includes(event.type) ||
    !isNonEmptyString(event.gameId)
  ) {
    return false;
  }

  if (
    Object.hasOwn(event, "score") &&
    (typeof event.score !== "number" || !Number.isFinite(event.score))
  ) {
    return false;
  }

  if (event.type === "score:changed" && !Number.isFinite(event.score)) {
    return false;
  }

  if (
    event.type === "checkpoint:reached" &&
    !isNonEmptyString(event.checkpointId)
  ) {
    return false;
  }

  return true;
}

function applyProgressEvent(current, event) {
  switch (event.type) {
    case "game:started":
      return { ...current, plays: current.plays + 1 };
    case "game:completed":
    case "score:changed":
      return {
        ...current,
        bestScore:
          event.score === undefined
            ? current.bestScore
            : Math.max(current.bestScore, event.score),
        completed: event.type === "game:completed" || current.completed,
      };
    case "checkpoint:reached":
      return current.checkpoints.includes(event.checkpointId)
        ? current
        : {
            ...current,
            checkpoints: [...current.checkpoints, event.checkpointId],
          };
    case "game:reset":
      return current;
    default:
      return current;
  }
}

export function createProgressStore() {
  let snapshot = Object.freeze({});
  const listeners = new Set();

  return Object.freeze({
    dispatch(event) {
      if (!validateEvent(event)) return false;

      const current = snapshot[event.gameId] ?? EMPTY_GAME_PROGRESS;
      const next = applyProgressEvent(current, event);
      if (next === current) return true;

      snapshot = Object.freeze({
        ...snapshot,
        [event.gameId]: Object.freeze({
          ...next,
          checkpoints: Object.freeze([...next.checkpoints]),
        }),
      });
      listeners.forEach((listener) => listener());
      return true;
    },
    getSnapshot() {
      return snapshot;
    },
    getGameProgress(gameId) {
      return snapshot[gameId] ?? EMPTY_GAME_PROGRESS;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  });
}

export const progressStore = createProgressStore();

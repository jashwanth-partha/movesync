export const PROGRESS_EVENT_TYPES = Object.freeze([
  "game:started",
  "game:completed",
  "checkpoint:reached",
  "score:changed",
  "game:reset",
]);

export const PROGRESS_STORAGE_KEY = "movesync.progress.v1";
export const PROGRESS_SCHEMA_VERSION = 1;

const EMPTY_GAME_PROGRESS = Object.freeze({
  plays: 0,
  bestScore: 0,
  completed: false,
  checkpoints: Object.freeze([]),
});

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function getStorage(storage) {
  if (storage !== undefined) return storage;

  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function freezeProgress(progress) {
  return Object.freeze(
    Object.fromEntries(
      Object.entries(progress).map(([gameId, gameProgress]) => [
        gameId,
        Object.freeze({
          ...gameProgress,
          checkpoints: Object.freeze([...gameProgress.checkpoints]),
        }),
      ]),
    ),
  );
}

export function validateProgressRecord(record) {
  if (
    !isRecord(record) ||
    record.schemaVersion !== PROGRESS_SCHEMA_VERSION ||
    typeof record.savedAt !== "string" ||
    !Number.isFinite(Date.parse(record.savedAt)) ||
    !isRecord(record.games)
  ) {
    return { valid: false, progress: null };
  }

  const progress = {};
  for (const [gameId, gameProgress] of Object.entries(record.games)) {
    if (
      !/^[\w-]{1,80}$/.test(gameId) ||
      !isRecord(gameProgress) ||
      !Number.isSafeInteger(gameProgress.plays) ||
      gameProgress.plays < 0 ||
      typeof gameProgress.bestScore !== "number" ||
      !Number.isFinite(gameProgress.bestScore) ||
      gameProgress.bestScore < 0 ||
      typeof gameProgress.completed !== "boolean" ||
      !Array.isArray(gameProgress.checkpoints) ||
      gameProgress.checkpoints.length > 128 ||
      !gameProgress.checkpoints.every(
        (checkpoint) =>
          isNonEmptyString(checkpoint) &&
          checkpoint.length <= 80,
      ) ||
      new Set(gameProgress.checkpoints).size !== gameProgress.checkpoints.length
    ) {
      return { valid: false, progress: null };
    }

    progress[gameId] = {
      plays: gameProgress.plays,
      bestScore: gameProgress.bestScore,
      completed: gameProgress.completed,
      checkpoints: [...gameProgress.checkpoints],
    };
  }

  return { valid: true, progress: freezeProgress(progress) };
}

export function loadProgress(storage) {
  const progressStorage = getStorage(storage);

  if (!progressStorage) {
    return {
      progress: freezeProgress({}),
      canSave: false,
      notice: "Browser storage is unavailable. Game progress cannot be saved.",
    };
  }

  let serialized;
  try {
    serialized = progressStorage.getItem(PROGRESS_STORAGE_KEY);
  } catch {
    return {
      progress: freezeProgress({}),
      canSave: false,
      notice: "Saved game progress could not be read and has been left untouched.",
    };
  }

  if (serialized === null) {
    return { progress: freezeProgress({}), canSave: true, notice: null };
  }

  let record;
  try {
    record = JSON.parse(serialized);
  } catch {
    return {
      progress: freezeProgress({}),
      canSave: false,
      notice: "Saved game progress is unreadable and has been preserved.",
    };
  }

  const result = validateProgressRecord(record);
  if (!result.valid) {
    return {
      progress: freezeProgress({}),
      canSave: false,
      notice: "Saved game progress is incompatible and has been preserved.",
    };
  }

  return { progress: result.progress, canSave: true, notice: null };
}

export function saveProgress(progress, storage) {
  const progressStorage = getStorage(storage);
  if (!progressStorage) {
    return { saved: false, error: "Browser storage is unavailable." };
  }

  const record = {
    schemaVersion: PROGRESS_SCHEMA_VERSION,
    savedAt: new Date().toISOString(),
    games: progress,
  };
  if (!validateProgressRecord(record).valid) {
    return { saved: false, error: "Game progress could not be validated." };
  }

  try {
    progressStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(record));
    return { saved: true, error: null };
  } catch {
    return {
      saved: false,
      error: "Game progress could not be saved. Check browser storage permissions and available space.",
    };
  }
}

export function validateEvent(event) {
  if (
    !event ||
    typeof event !== "object" ||
    !PROGRESS_EVENT_TYPES.includes(event.type) ||
    !isNonEmptyString(event.gameId) ||
    !/^[\w-]{1,80}$/.test(event.gameId)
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
    (!isNonEmptyString(event.checkpointId) ||
      event.checkpointId.length > 80)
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
      return current.completed || current.checkpoints.length > 0
        ? { ...current, completed: false, checkpoints: [] }
        : current;
    default:
      return current;
  }
}

export function createProgressStore({ storage } = {}) {
  const loaded = loadProgress(storage);
  let snapshot = loaded.progress;
  let canSave = loaded.canSave;
  let persistenceNotice = loaded.notice;
  const listeners = new Set();

  return Object.freeze({
    dispatch(event) {
      if (!validateEvent(event)) return false;

      const current = snapshot[event.gameId] ?? EMPTY_GAME_PROGRESS;
      const next = applyProgressEvent(current, event);
      if (next === current) return true;

      snapshot = freezeProgress({
        ...snapshot,
        [event.gameId]: {
          ...next,
          checkpoints: [...next.checkpoints],
        },
      });
      if (canSave) {
        const result = saveProgress(snapshot, storage);
        persistenceNotice = result.saved ? null : result.error;
      }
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
    getPersistenceNotice() {
      return persistenceNotice;
    },
  });
}

export const progressStore = createProgressStore();

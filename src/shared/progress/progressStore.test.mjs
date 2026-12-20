import assert from "node:assert/strict";
import test from "node:test";
import {
  createProgressStore,
  loadProgress,
  PROGRESS_SCHEMA_VERSION,
  PROGRESS_STORAGE_KEY,
  validateProgressRecord,
  validateEvent,
} from "./progressStore.mjs";

function memoryStorage(initialValues = {}) {
  const values = new Map(Object.entries(initialValues));

  return {
    getItem(key) {
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      values.set(key, value);
    },
    values,
  };
}

test("validates known event types and required fields", () => {
  assert.equal(validateEvent({ type: "game:started", gameId: "hoop-drop" }), true);
  assert.equal(validateEvent({ type: "game:unknown", gameId: "hoop-drop" }), false);
  assert.equal(validateEvent({ type: "game:started" }), false);
  assert.equal(
    validateEvent({ type: "game:started", gameId: "not a game id" }),
    false,
  );
  assert.equal(
    validateEvent({ type: "checkpoint:reached", gameId: "grove" }),
    false,
  );
});

test("rejects non-finite and missing changed scores", () => {
  assert.equal(
    validateEvent({ type: "score:changed", gameId: "hoop-drop", score: 2 }),
    true,
  );
  assert.equal(
    validateEvent({
      type: "score:changed",
      gameId: "hoop-drop",
      score: Number.NaN,
    }),
    false,
  );
  assert.equal(
    validateEvent({
      type: "game:completed",
      gameId: "hoop-drop",
      score: Number.POSITIVE_INFINITY,
    }),
    false,
  );
});

test("invalid events do not change progress", () => {
  const store = createProgressStore();
  const before = store.getSnapshot();

  assert.equal(
    store.dispatch({ type: "score:changed", gameId: "grove", score: Infinity }),
    false,
  );
  assert.equal(store.getSnapshot(), before);
});

test("persists and restores progress in a versioned record", () => {
  const storage = memoryStorage();
  const store = createProgressStore({ storage });

  assert.equal(
    store.dispatch({ type: "game:started", gameId: "clockwork-grove" }),
    true,
  );
  assert.equal(
    store.dispatch({
      type: "checkpoint:reached",
      gameId: "clockwork-grove",
      checkpointId: "gear-seated",
    }),
    true,
  );
  store.dispatch({
    type: "checkpoint:reached",
    gameId: "clockwork-grove",
    checkpointId: "gear-seated",
  });
  store.dispatch({
    type: "score:changed",
    gameId: "clockwork-grove",
    score: 2,
  });
  store.dispatch({
    type: "game:completed",
    gameId: "clockwork-grove",
    score: 3,
  });

  const record = JSON.parse(storage.getItem(PROGRESS_STORAGE_KEY));
  assert.equal(record.schemaVersion, PROGRESS_SCHEMA_VERSION);
  assert.equal(
    store.getPersistenceNotice(),
    null,
  );

  const restored = createProgressStore({ storage });
  assert.deepEqual(restored.getGameProgress("clockwork-grove"), {
    plays: 1,
    bestScore: 3,
    completed: true,
    checkpoints: ["gear-seated"],
  });
});

test("game reset clears only completion and checkpoints for that game", () => {
  const storage = memoryStorage();
  const store = createProgressStore({ storage });
  store.dispatch({ type: "game:started", gameId: "clockwork-grove" });
  store.dispatch({
    type: "checkpoint:reached",
    gameId: "clockwork-grove",
    checkpointId: "gear-seated",
  });
  store.dispatch({
    type: "game:completed",
    gameId: "clockwork-grove",
    score: 3,
  });
  store.dispatch({ type: "game:started", gameId: "hoop-drop" });
  store.dispatch({
    type: "checkpoint:reached",
    gameId: "hoop-drop",
    checkpointId: "basket-hit",
  });
  store.dispatch({
    type: "game:completed",
    gameId: "hoop-drop",
    score: 5,
  });

  store.dispatch({ type: "game:reset", gameId: "clockwork-grove" });

  assert.deepEqual(store.getGameProgress("clockwork-grove"), {
    plays: 1,
    bestScore: 3,
    completed: false,
    checkpoints: [],
  });
  assert.deepEqual(store.getGameProgress("hoop-drop"), {
    plays: 1,
    bestScore: 5,
    completed: true,
    checkpoints: ["basket-hit"],
  });
  assert.deepEqual(
    createProgressStore({ storage }).getGameProgress("clockwork-grove"),
    {
      plays: 1,
      bestScore: 3,
      completed: false,
      checkpoints: [],
    },
  );
});

test("rejects malformed or unsupported progress without overwriting it", () => {
  const invalidRecords = [
    "{not-json",
    JSON.stringify({ schemaVersion: 0 }),
    JSON.stringify({
      schemaVersion: PROGRESS_SCHEMA_VERSION,
      savedAt: new Date().toISOString(),
      games: {
        "clockwork-grove": {
          plays: -1,
          bestScore: 3,
          completed: true,
          checkpoints: [],
        },
      },
    }),
  ];

  for (const serialized of invalidRecords) {
    const storage = memoryStorage({ [PROGRESS_STORAGE_KEY]: serialized });
    const loaded = loadProgress(storage);
    const store = createProgressStore({ storage });

    assert.equal(loaded.canSave, false);
    assert.match(loaded.notice, /preserved|untouched/);
    assert.equal(storage.getItem(PROGRESS_STORAGE_KEY), serialized);
    store.dispatch({ type: "game:started", gameId: "hoop-drop" });
    assert.equal(storage.getItem(PROGRESS_STORAGE_KEY), serialized);
    assert.match(store.getPersistenceNotice(), /preserved|untouched/);
  }
});

test("validates all persisted progress fields", () => {
  const record = {
    schemaVersion: PROGRESS_SCHEMA_VERSION,
    savedAt: new Date().toISOString(),
    games: {
      "clockwork-grove": {
        plays: 2,
        bestScore: 3,
        completed: true,
        checkpoints: ["gear-seated"],
      },
    },
  };

  assert.equal(validateProgressRecord(record).valid, true);
  record.games["clockwork-grove"].checkpoints.push("gear-seated");
  assert.equal(validateProgressRecord(record).valid, false);
  record.games["clockwork-grove"].checkpoints = ["gear-seated"];
  record.games["clockwork-grove"].bestScore = Number.NaN;
  assert.equal(validateProgressRecord(record).valid, false);
  assert.equal(
    validateEvent({
      type: "checkpoint:reached",
      gameId: "grove",
      checkpointId: "x".repeat(81),
    }),
    false,
  );
});

test("reports unavailable and failing storage without throwing", () => {
  const failingStorage = {
    getItem() {
      return null;
    },
    setItem() {
      throw new Error("quota");
    },
  };
  const store = createProgressStore({ storage: failingStorage });
  store.dispatch({ type: "game:started", gameId: "hoop-drop" });

  assert.match(store.getPersistenceNotice(), /could not be saved/);
  assert.equal(loadProgress(null).canSave, false);
  assert.match(loadProgress(null).notice, /unavailable/);
});

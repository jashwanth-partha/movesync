import assert from "node:assert/strict";
import test from "node:test";
import {
  createProgressStore,
  validateEvent,
} from "./progressStore.mjs";

test("validates known event types and required fields", () => {
  assert.equal(validateEvent({ type: "game:started", gameId: "hoop-drop" }), true);
  assert.equal(validateEvent({ type: "game:unknown", gameId: "hoop-drop" }), false);
  assert.equal(validateEvent({ type: "game:started" }), false);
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

test("reduces validated events into per-game progress", () => {
  const store = createProgressStore();
  const dispatch = store.dispatch;

  assert.equal(dispatch({ type: "game:started", gameId: "clockwork-grove" }), true);
  assert.equal(
    dispatch({
      type: "checkpoint:reached",
      gameId: "clockwork-grove",
      checkpointId: "gear-seated",
    }),
    true,
  );
  dispatch({
    type: "checkpoint:reached",
    gameId: "clockwork-grove",
    checkpointId: "gear-seated",
  });
  dispatch({
    type: "score:changed",
    gameId: "clockwork-grove",
    score: 2,
  });
  dispatch({
    type: "game:completed",
    gameId: "clockwork-grove",
    score: 3,
  });
  dispatch({ type: "game:reset", gameId: "clockwork-grove" });
  dispatch({ type: "game:started", gameId: "hoop-drop" });

  assert.deepEqual(store.getGameProgress("clockwork-grove"), {
    plays: 1,
    bestScore: 3,
    completed: true,
    checkpoints: ["gear-seated"],
  });
  assert.deepEqual(store.getGameProgress("hoop-drop"), {
    plays: 1,
    bestScore: 0,
    completed: false,
    checkpoints: [],
  });
});

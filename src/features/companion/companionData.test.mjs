import test from "node:test";
import assert from "node:assert/strict";
import {
  checkAnswer,
  COMPANION_ORDER,
  generatePatternSequence,
  getCompanionProfile,
} from "./companionData.mjs";

test("companion profiles cover Piku, Tiku, and Miku with distinct blueprints", () => {
  assert.deepEqual(COMPANION_ORDER, ["blob", "bunny", "bot"]);
  assert.equal(getCompanionProfile("blob").name, "Piku");
  assert.equal(getCompanionProfile("bunny").name, "Tiku");
  assert.equal(getCompanionProfile("bot").name, "Miku");
  assert.equal(getCompanionProfile("unknown").id, "blob");
});

test("answer validation and pattern sequence generation are deterministic", () => {
  assert.equal(checkAnswer("Brass gear", "brass gear"), true);
  assert.equal(checkAnswer("Orbit ring", "Brass gear"), false);

  const seqA = generatePatternSequence(5, 42);
  const seqB = generatePatternSequence(5, 42);
  assert.equal(seqA.length, 5);
  assert.deepEqual(seqA, seqB);
  assert.equal(seqA.every((n) => n >= 0 && n <= 3), true);
});

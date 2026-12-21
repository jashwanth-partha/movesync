import test from "node:test";
import assert from "node:assert/strict";
import { findCreatureNear, findToyNear } from "./gestureInteractions.mjs";

function makeObject(kind, id, x, z) {
  return {
    position: { x, y: 0, z },
    userData: { kind, creatureId: id },
  };
}

test("findCreatureNear returns null for empty objects", () => {
  assert.equal(findCreatureNear([], 0, 0, 2.6), null);
});

test("findCreatureNear ignores toys", () => {
  const objects = [makeObject("toy", "toy-1", 0, 0)];
  assert.equal(findCreatureNear(objects, 0, 0, 2.6), null);
});

test("findCreatureNear finds nearest creature within radius", () => {
  const objects = [
    makeObject("creature", "blob", 0, 0),
    makeObject("creature", "bunny", 5, 5),
  ];
  const result = findCreatureNear(objects, 0.1, 0.1, 2.6);
  assert.equal(result.userData.creatureId, "blob");
});

test("findCreatureNear returns null when all creatures outside radius", () => {
  const objects = [makeObject("creature", "blob", 10, 10)];
  assert.equal(findCreatureNear(objects, 0, 0, 2.6), null);
});

test("findCreatureNear returns nearest when multiple in radius", () => {
  const objects = [
    makeObject("creature", "far", 2, 2),
    makeObject("creature", "near", 0.5, 0.5),
  ];
  const result = findCreatureNear(objects, 0, 0, 2.6);
  assert.equal(result.userData.creatureId, "near");
});

test("findToyNear returns null for empty objects", () => {
  assert.equal(findToyNear([], 0, 0, 3.0), null);
});

test("findToyNear ignores creatures", () => {
  const objects = [makeObject("creature", "blob", 0, 0)];
  assert.equal(findToyNear(objects, 0, 0, 3.0), null);
});

test("findToyNear finds nearest toy within radius", () => {
  const objects = [
    makeObject("toy", "toy-1", 0, 0),
    makeObject("toy", "toy-2", 5, 5),
  ];
  const result = findToyNear(objects, 0.1, 0.1, 3.0);
  assert.equal(result.userData.creatureId, "toy-1");
});

test("findToyNear returns null when all toys outside radius", () => {
  const objects = [makeObject("toy", "toy-1", 10, 10)];
  assert.equal(findToyNear(objects, 0, 0, 3.0), null);
});

test("findToyNear returns nearest when multiple in radius", () => {
  const objects = [
    makeObject("toy", "far", 2, 2),
    makeObject("toy", "near", 0.5, 0.5),
  ];
  const result = findToyNear(objects, 0, 0, 3.0);
  assert.equal(result.userData.creatureId, "near");
});
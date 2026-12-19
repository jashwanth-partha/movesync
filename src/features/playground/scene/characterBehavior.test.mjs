import assert from "node:assert/strict";
import test from "node:test";
import { BoxGeometry, Mesh, MeshBasicMaterial, Scene } from "three";
import { disposeObjectResources } from "./actors.js";
import {
  findNearestToy,
  getMotionScale,
  isCooldownReady,
} from "./characterBehavior.mjs";

test("reduced motion uses a smaller motion scale", () => {
  assert.equal(getMotionScale(false), 1);
  assert.equal(getMotionScale(true), 0.12);
});

test("cooldowns allow first use and enforce the exact boundary", () => {
  assert.equal(isCooldownReady(undefined, 0, 4), true);
  assert.equal(isCooldownReady(10, 13.99, 4), false);
  assert.equal(isCooldownReady(10, 14, 4), true);
});

test("nearest toy ignores creatures and chooses by horizontal distance", () => {
  const creature = {
    userData: { kind: "creature" },
    position: { x: 0.1, y: 0, z: 0.1 },
  };
  const distantToy = {
    userData: { kind: "toy" },
    position: { x: 3, y: 100, z: 0 },
  };
  const nearestToy = {
    userData: { kind: "toy" },
    position: { x: 0, y: -100, z: 0.5 },
  };

  assert.equal(
    findNearestToy({ x: 0, z: 0 }, [creature, distantToy, nearestToy]),
    nearestToy,
  );
});

test("nearest toy returns null when no toys exist", () => {
  assert.equal(findNearestToy({ x: 0, z: 0 }, []), null);
});

test("scene disposal releases attached geometry and materials", () => {
  const scene = new Scene();
  const geometry = new BoxGeometry();
  const material = new MeshBasicMaterial();
  let geometryDisposed = false;
  let materialDisposed = false;

  geometry.addEventListener("dispose", () => {
    geometryDisposed = true;
  });
  material.addEventListener("dispose", () => {
    materialDisposed = true;
  });
  scene.add(new Mesh(geometry, material));

  disposeObjectResources(scene);

  assert.equal(geometryDisposed, true);
  assert.equal(materialDisposed, true);
});

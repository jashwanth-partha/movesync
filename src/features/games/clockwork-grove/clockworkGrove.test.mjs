import assert from "node:assert/strict";
import test from "node:test";
import {
  createClockworkGroveController,
} from "./clockworkGrove.js";
import { createProgressStore } from "../../../shared/progress/progressStore.mjs";

function createWorldInterface() {
  const layers = new Set();
  const objects = [
    {
      creatureId: "blob",
      object: {
        position: { x: -3.05, y: 0.62, z: 0.15 },
        userData: {},
      },
    },
    {
      creatureId: "bunny",
      object: {
        position: { x: 0.25, y: 0, z: 0.95 },
        userData: { jumpHeight: 0, jumpVelocity: 0 },
      },
    },
    {
      creatureId: "bot",
      object: {
        position: { x: 2, y: 0, z: 0 },
        userData: {},
      },
    },
  ];

  const world = {
    layers,
    getObjects: () => objects,
    addGameLayer: (layer) => {
      layer.parent = world;
      layers.add(layer);
    },
    removeGameLayer: (layer) => {
      layer.parent = null;
      layers.delete(layer);
    },
    dispose() {},
  };

  return world;
}

test("Grove starts, pauses, resumes, and freezes puzzle updates while paused", () => {
  const world = createWorldInterface();
  const controller = createClockworkGroveController({
    worldInterface: world,
    progressStore: createProgressStore(),
  });

  controller.start();
  assert.equal(controller.status, "playing");
  assert.equal(world.layers.size, 1);
  assert.equal(controller.activate("blob").includes("sent the gear"), true);

  const gearX = controller.level.gear.position.x;
  controller.pause();
  controller.update(1, 1);
  assert.equal(controller.status, "paused");
  assert.equal(controller.level.gear.position.x, gearX);

  controller.resume();
  controller.update(0.02, 0.02);
  assert.equal(controller.status, "playing");
  assert.notEqual(controller.level.gear.position.x, gearX);
  controller.dispose();
});

test("Grove checkpoints, completes, resets, and replays without stale layers", () => {
  const world = createWorldInterface();
  const progress = createProgressStore();
  const controller = createClockworkGroveController({
    worldInterface: world,
    progressStore: progress,
  });

  controller.start();
  for (let step = 1; step <= 3; step += 1) {
    controller.level.step = step;
    controller.level.onStepComplete(step, `checkpoint ${step}`);
  }

  assert.equal(controller.status, "finished");
  assert.deepEqual(progress.getGameProgress("clockwork-grove"), {
    plays: 1,
    bestScore: 3,
    completed: true,
    checkpoints: ["gear-seated", "bell-switch-rung", "energy-redirected"],
  });

  controller.reset();
  assert.equal(controller.status, "idle");
  assert.equal(controller.level, null);
  assert.equal(world.layers.size, 0);

  controller.replay();
  assert.equal(controller.status, "playing");
  assert.equal(controller.getSnapshot().step, 0);
  assert.equal(world.layers.size, 1);
  assert.equal(progress.getGameProgress("clockwork-grove").plays, 2);

  controller.reset();
  assert.equal(world.layers.size, 0);
  controller.dispose();
});

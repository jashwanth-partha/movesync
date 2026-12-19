import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { createProgressStore } from "../../../shared/progress/progressStore.mjs";
import { HoopDropController } from "./hoopDrop.js";
import {
  getNextHoopSpotIndex,
  getRemainingRoundSeconds,
  HOOP_DROP_DURATION_SECONDS,
  HOOP_INNER_RADIUS,
  HOOP_REST_HEIGHT,
  HOOP_SPOTS,
  isHoopDropRoundOver,
  isInsideHoop,
} from "./hoopDropLogic.mjs";

function createHoopController() {
  const scene = new THREE.Scene();
  const toy = new THREE.Group();
  toy.userData.kind = "toy";
  toy.userData.radius = 0.38;
  toy.userData.vx = 0;
  toy.userData.vy = 0;
  toy.userData.vz = 0;
  toy.scale.setScalar(1);
  toy.position.set(HOOP_SPOTS[0].x, HOOP_REST_HEIGHT, HOOP_SPOTS[0].z);
  scene.add(toy);

  const worldInterface = {
    getObjects: () => [{ object: toy, kind: "toy" }],
    addGameLayer: (layer) => scene.add(layer),
    removeGameLayer: (layer) => scene.remove(layer),
    dispose() {},
  };
  const progressStore = createProgressStore();
  const controller = new HoopDropController({
    worldInterface,
    progressStore,
  });

  return { controller, progressStore, scene, toy };
}

test("hoop containment requires the toy to fit inside the ring", () => {
  const spot = HOOP_SPOTS[0];
  const toyRadius = 0.3;

  assert.equal(isInsideHoop(spot, spot, toyRadius), true);
  assert.equal(
    isInsideHoop(
      { x: spot.x + HOOP_INNER_RADIUS - toyRadius + 0.01, z: spot.z },
      spot,
      toyRadius,
    ),
    false,
  );
  assert.equal(isInsideHoop({ x: NaN, z: 0 }, spot, toyRadius), false);
});

test("successful drops rotate to a different fixed spot", () => {
  assert.equal(getNextHoopSpotIndex(0), 1);
  assert.equal(getNextHoopSpotIndex(1), 2);
  assert.equal(getNextHoopSpotIndex(2), 0);
  assert.equal(getNextHoopSpotIndex(1.5), 0);
});

test("round timer counts down to zero and finishes at 45 seconds", () => {
  assert.equal(getRemainingRoundSeconds(0), HOOP_DROP_DURATION_SECONDS);
  assert.equal(getRemainingRoundSeconds(44.1), 1);
  assert.equal(getRemainingRoundSeconds(45), 0);
  assert.equal(isHoopDropRoundOver(44.99), false);
  assert.equal(isHoopDropRoundOver(45), true);
});

test("only a player-released toy inside the hoop scores and respawns", () => {
  const { controller, progressStore, scene, toy } = createHoopController();
  controller.start();

  controller.update(1);
  assert.equal(controller.score, 0);

  assert.equal(controller.handleToyDrop(toy), true);
  controller.update(0.016);
  assert.equal(controller.score, 1);
  assert.equal(controller.getSnapshot().spotIndex, 1);
  assert.equal(progressStore.getGameProgress("hoop-drop").bestScore, 1);
  assert.notDeepEqual(
    { x: toy.position.x, z: toy.position.z },
    HOOP_SPOTS[1],
  );
  assert.equal(controller.group.parent, scene);

  controller.reset();
  assert.equal(controller.group, null);
  assert.equal(controller.hoop, null);
  assert.equal(scene.children.length, 1);
  controller.dispose();
});

test("pause freezes the round and suspend/resume disposes and restores visuals", () => {
  const { controller, progressStore, scene } = createHoopController();
  controller.start();
  controller.pause();
  controller.update(20);
  assert.equal(controller.getSnapshot().remainingSeconds, 45);

  controller.suspend();
  assert.equal(controller.group, null);
  assert.equal(scene.children.length, 1);

  controller.resume();
  assert.equal(controller.status, "playing");
  assert.equal(controller.group.parent, scene);
  controller.update(45);
  assert.equal(controller.status, "finished");
  assert.equal(controller.getSnapshot().remainingSeconds, 0);
  assert.equal(controller.group, null);
  assert.equal(progressStore.getGameProgress("hoop-drop").completed, true);

  controller.replay();
  assert.equal(controller.status, "playing");
  assert.equal(controller.getSnapshot().remainingSeconds, 45);
  assert.equal(controller.score, 0);
  assert.equal(controller.group.parent, scene);
  assert.equal(progressStore.getGameProgress("hoop-drop").plays, 2);
  controller.reset();
  assert.equal(controller.group, null);
  controller.dispose();
});

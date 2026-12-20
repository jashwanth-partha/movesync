import * as THREE from "three";

import { CREATURES } from "../data";
import { makeCreature, makeToy } from "./actors";
import { findNearestToy, isCooldownReady } from "./characterBehavior.mjs";

export const TOY_PULSE_RADIUS = 2.8;
export const TOY_PULSE_DURATION = 1.5;
const MIKU_PULSE_COOLDOWN = 4;
const TIKU_HOP_COOLDOWN = 2.6;

export function createSceneObject(worldObject, withMotion = false) {
  const color = Number.parseInt(worldObject.color.slice(1), 16);
  const object =
    worldObject.kind === "creature"
      ? makeCreature(
          CREATURES.find((creature) => creature.id === worldObject.creatureId).type,
          color,
        )
      : makeToy(color, worldObject.shape);

  object.userData.worldId = worldObject.id;
  object.userData.phase = Math.random() * Math.PI * 2;

  if (worldObject.kind === "creature") {
    const creature = CREATURES.find(
      (item) => item.id === worldObject.creatureId,
    );
    object.position.set(worldObject.position.x, 0, worldObject.position.z);
    object.userData.name = creature.name;
    object.userData.creatureId = creature.id;
    object.userData.personality = creature.personality;
    object.userData.homeX = worldObject.position.x;
    object.userData.homeZ = worldObject.position.z;
    object.userData.jumpVelocity = 0;
    object.userData.jumpHeight = 0;
    object.userData.reactionUntil = 0;
    return object;
  }

  object.position.set(worldObject.position.x, 0.4, worldObject.position.z);
  object.scale.setScalar(worldObject.scale);
  object.userData.shape = worldObject.shape;
  object.userData.vx = withMotion ? (Math.random() - 0.5) * 1.8 : 0;
  object.userData.vy = withMotion ? 1.4 + Math.random() * 1.2 : 0;
  object.userData.vz = withMotion ? (Math.random() - 0.5) * 1.8 : 0;
  object.userData.bounce = 0.58;
  object.userData.radius = worldObject.shape === "ring" ? 0.42 : 0.38;
  object.userData.reactionUntil = 0;
  return object;
}

export function findCreature(api, creatureId) {
  return api.objects.find(
    (object) =>
      object.userData.kind === "creature" &&
      object.userData.creatureId === creatureId,
  );
}

function finishCharacterMovement(object, queueWorldSave) {
  object.userData.homeX = object.position.x;
  object.userData.homeZ = object.position.z;
  object.userData.characterInteraction = null;
  queueWorldSave();
}

function nudgeToy(tiku, toy) {
  const dx = toy.position.x - tiku.position.x;
  const dz = toy.position.z - tiku.position.z;
  const distance = Math.hypot(dx, dz);
  const directionX = distance > 0.001 ? dx / distance : 1;
  const directionZ = distance > 0.001 ? dz / distance : 0;

  toy.userData.vx = (toy.userData.vx || 0) + directionX * 1.6;
  toy.userData.vz = (toy.userData.vz || 0) + directionZ * 1.6;
  toy.userData.vy = Math.max(toy.userData.vy || 0, 1.5);
}

export function startCuriousDrift(api, x, z) {
  const piku = findCreature(api, "blob");
  if (!piku) return false;

  piku.userData.characterInteraction = {
    type: "curious-drift",
    targetX: THREE.MathUtils.clamp(x, -5, 5),
    targetZ: THREE.MathUtils.clamp(z, -3.5, 3.5),
    endsAt: api.interactionTime + 3,
  };
  return true;
}

export function startTikuHop(api, reducedMotion) {
  const tiku = findCreature(api, "bunny");
  if (!tiku) return false;

  const now = api.interactionTime;
  if (
    !isCooldownReady(
      tiku.userData.lastToyHopAt,
      now,
      TIKU_HOP_COOLDOWN,
    )
  ) {
    return false;
  }

  const toy = findNearestToy(tiku.position, api.objects);
  if (!toy) return false;

  tiku.userData.lastToyHopAt = now;
  tiku.userData.characterInteraction = {
    type: "hop-to-toy",
    toy,
    endsAt: now + TIKU_HOP_COOLDOWN,
    nudged: false,
  };
  tiku.userData.jumpVelocity = Math.max(
    tiku.userData.jumpVelocity || 0,
    reducedMotion ? 2.8 : 4.8,
  );
  return true;
}

function restoreToyPulse(toy) {
  if (!toy.userData.lightPulseActive) return;

  const material = toy.children[0]?.material;
  if (material) {
    material.emissive.setHex(toy.userData.pulseOriginalEmissive);
    material.emissiveIntensity = toy.userData.pulseOriginalIntensity;
  }

  delete toy.userData.lightPulseActive;
  delete toy.userData.pulseOriginalEmissive;
  delete toy.userData.pulseOriginalIntensity;
}

export function endMikuPulse(api) {
  if (!api.lightPulse) return;

  api.objects.forEach((object) => {
    if (object.userData.kind === "toy") restoreToyPulse(object);
  });
  api.lightPulse.owner.userData.characterInteraction = null;
  api.lightPulse = null;
  api.pulseRing.visible = false;
  api.pulseRing.material.opacity = 0;
  api.pulseRing.scale.setScalar(1);
}

export function startMikuPulse(api, miku, reducedMotion) {
  const now = api.interactionTime;
  if (
    !isCooldownReady(
      miku.userData.lastLightPulseAt,
      now,
      MIKU_PULSE_COOLDOWN,
    )
  ) {
    return false;
  }

  const radiusSquared = TOY_PULSE_RADIUS * TOY_PULSE_RADIUS;
  api.objects.forEach((object) => {
    if (object.userData.kind !== "toy") return;

    const dx = object.position.x - miku.position.x;
    const dz = object.position.z - miku.position.z;
    if (dx * dx + dz * dz > radiusSquared) return;

    const material = object.children[0]?.material;
    if (!material) return;

    object.userData.pulseOriginalEmissive = material.emissive.getHex();
    object.userData.pulseOriginalIntensity = material.emissiveIntensity;
    object.userData.lightPulseActive = true;
    material.emissive.setHex(0xd9f27a);
    material.emissiveIntensity = 0.35;
  });

  const endsAt = now + TOY_PULSE_DURATION;
  miku.userData.lastLightPulseAt = now;
  miku.userData.characterInteraction = { type: "light-pulse" };
  api.lightPulse = { owner: miku, startedAt: now, endsAt };
  api.pulseRing.position.set(miku.position.x, 0.04, miku.position.z);
  api.pulseRing.visible = true;
  api.pulseRing.scale.setScalar(reducedMotion ? 1 : 0.72);
  api.pulseRing.material.opacity = reducedMotion ? 0.28 : 0.42;
  return true;
}

export function cancelCharacterInteraction(api, character) {
  character.userData.characterInteraction = null;
  if (
    character.userData.creatureId === "bot" &&
    api.lightPulse?.owner === character
  ) {
    endMikuPulse(api);
  }
}

function getObjectColor(object) {
  let color = null;
  object.traverse((child) => {
    if (color || !child.isMesh) return;

    const materials = Array.isArray(child.material)
      ? child.material
      : [child.material];
    const tintMaterial = materials.find(
      (material) => material?.userData?.studioTint,
    );
    if (tintMaterial) color = `#${tintMaterial.color.getHexString()}`;
  });
  return color;
}

export function captureLivingWorld(api, preferences) {
  const objects = api.objects.map((object) => {
    const color = getObjectColor(object);
    const position =
      object.userData.kind === "creature"
        ? {
            x: object.userData.homeX,
            y: 0,
            z: object.userData.homeZ,
          }
        : {
            x: object.position.x,
            y: 0.4,
            z: object.position.z,
          };

    if (object.userData.kind === "creature") {
      const creature = CREATURES.find(
        (item) => item.id === object.userData.creatureId,
      );
      return {
        id: object.userData.worldId,
        kind: "creature",
        creatureId: creature.id,
        name: creature.name,
        modelType: creature.type,
        color,
        position,
      };
    }

    return {
      id: object.userData.worldId,
      kind: "toy",
      shape: object.userData.shape,
      color,
      scale: object.scale.x,
      position,
    };
  });

  return { ...preferences, objects };
}

// Complementary gesture-powered interaction layer for the Living World.
// Separate from the existing hand-movement pipeline (handDrag pinch-to-grab/
// drag). Only runs when no drag is active, so it never interferes with the
// existing grab-and-move behaviour.

import * as THREE from "three";
import { isCooldownReady } from "./characterBehavior.mjs";

const CREATURE_RADIUS = 2.6;
const TOY_RADIUS = 3.0;

const COOLDOWN_MS = {
  point: 1500,
  fist: 1200,
  "open-palm": 1500,
  swipe: 1000,
  "two-hand": 2200,
  pet: 1000,
};

export function findCreatureNear(objects, worldX, worldZ, radius) {
  let nearest = null;
  let nearestDistSq = Infinity;
  const radiusSq = radius * radius;
  for (const object of objects) {
    if (object.userData.kind !== "creature") continue;
    const dx = object.position.x - worldX;
    const dz = object.position.z - worldZ;
    const distSq = dx * dx + dz * dz;
    if (distSq < nearestDistSq && distSq <= radiusSq) {
      nearest = object;
      nearestDistSq = distSq;
    }
  }
  return nearest;
}

export function findToyNear(objects, worldX, worldZ, radius) {
  let nearest = null;
  let nearestDistSq = Infinity;
  const radiusSq = radius * radius;
  for (const object of objects) {
    if (object.userData.kind !== "toy") continue;
    const dx = object.position.x - worldX;
    const dz = object.position.z - worldZ;
    const distSq = dx * dx + dz * dz;
    if (distSq < nearestDistSq && distSq <= radiusSq) {
      nearest = object;
      nearestDistSq = distSq;
    }
  }
  return nearest;
}

function triggerCreatureReaction(creature, kind, now) {
  creature.userData.reactionUntil = now + 900;
  if (kind === "fist") {
    creature.userData.jumpVelocity = Math.max(
      creature.userData.jumpVelocity || 0,
      creature.userData.creatureId === "bunny" ? 3.0 : 2.5,
    );
  } else if (kind === "open-palm") {
    creature.userData.jumpVelocity = Math.max(
      creature.userData.jumpVelocity || 0,
      creature.userData.creatureId === "bunny" ? 5.0 : 4.0,
    );
  } else if (kind === "point") {
    creature.userData.jumpVelocity = Math.max(
      creature.userData.jumpVelocity || 0,
      creature.userData.creatureId === "bunny" ? 3.5 : 3.0,
    );
  } else if (kind === "pet") {
    creature.userData.jumpVelocity = Math.max(
      creature.userData.jumpVelocity || 0,
      creature.userData.creatureId === "bunny" ? 3.2 : 2.8,
    );
  }
}

export function createGestureInteractionController(api) {
  const lastInteractionAt = {};
  let wasHandDragging = false;

  return {
    update(gestureData, now) {
      const {
        pose,
        handWorldPosition,
        handDragActive,
        setSelected,
        setMessage,
        playBounce,
        playChime,
        playCelebration,
        experience,
      } = gestureData;

      if (experience !== "world") return;

      // Never interfere with the existing pinch-to-grab/drag pipeline
      if (handDragActive) {
        wasHandDragging = true;
        return;
      }

      // Pinch release near a creature → "petted" reaction
      if (wasHandDragging && !handDragActive && handWorldPosition) {
        if (isCooldownReady(lastInteractionAt.pet, now, COOLDOWN_MS.pet)) {
          const creature = findCreatureNear(
            api.objects,
            handWorldPosition.x,
            handWorldPosition.z,
            CREATURE_RADIUS,
          );
          if (creature) {
            lastInteractionAt.pet = now;
            triggerCreatureReaction(creature, "pet", now);
            setMessage(`${creature.userData.name} enjoyed that.`);
            playBounce();
          }
        }
        wasHandDragging = false;
      }

      if (!handWorldPosition) return;

      const { x: wx, z: wz } = handWorldPosition;

      // Pointing: select a nearby creature
      if (pose === "point") {
        if (isCooldownReady(lastInteractionAt.point, now, COOLDOWN_MS.point)) {
          const creature = findCreatureNear(api.objects, wx, wz, CREATURE_RADIUS);
          if (creature && creature.userData.creatureId !== api.selectedCreatureId) {
            lastInteractionAt.point = now;
            setSelected(creature.userData.creatureId);
            triggerCreatureReaction(creature, "point", now);
            setMessage(`${creature.userData.name} noticed you pointing.`);
            playBounce();
          }
        }
        return;
      }

      // Fist: creature ducks / hides
      if (pose === "fist") {
        if (isCooldownReady(lastInteractionAt.fist, now, COOLDOWN_MS.fist)) {
          const creature = findCreatureNear(api.objects, wx, wz, CREATURE_RADIUS);
          if (creature) {
            lastInteractionAt.fist = now;
            triggerCreatureReaction(creature, "fist", now);
            setMessage(`${creature.userData.name} ducks away!`);
            playBounce();
          }
        }
        return;
      }

      // Open palm: creature waves / celebrates
      if (pose === "open-palm") {
        if (isCooldownReady(lastInteractionAt["open-palm"], now, COOLDOWN_MS["open-palm"])) {
          const creature = findCreatureNear(api.objects, wx, wz, CREATURE_RADIUS);
          if (creature) {
            lastInteractionAt["open-palm"] = now;
            triggerCreatureReaction(creature, "open-palm", now);
            setMessage(`${creature.userData.name} waves back!`);
            playCelebration();
          }
        }
        return;
      }

      // Swipe: launch nearest toy in swipe direction
      if (pose === "swipe-left" || pose === "swipe-right") {
        if (isCooldownReady(lastInteractionAt.swipe, now, COOLDOWN_MS.swipe)) {
          const toy = findToyNear(api.objects, wx, wz, TOY_RADIUS);
          if (toy) {
            lastInteractionAt.swipe = now;
            const direction = pose === "swipe-right" ? 1 : -1;
            toy.userData.vx = (toy.userData.vx || 0) + direction * 4.0;
            toy.userData.vz = (toy.userData.vz || 0) + (Math.random() - 0.5) * 2.0;
            toy.userData.vy = Math.max(toy.userData.vy || 0, 3.2);
            setMessage("Toy launched!");
            playChime(660);
          }
        }
        return;
      }

      // Two-hand: all creatures celebrate
      if (pose === "two-hand") {
        if (isCooldownReady(lastInteractionAt["two-hand"], now, COOLDOWN_MS["two-hand"])) {
          lastInteractionAt["two-hand"] = now;
          let count = 0;
          api.objects.forEach((object) => {
            if (object.userData.kind === "creature") {
              triggerCreatureReaction(object, "open-palm", now);
              count += 1;
            }
          });
          playCelebration();
          setMessage(`${count} creature${count !== 1 ? "s" : ""} celebrate together!`);
        }
        return;
      }
    },

    reset() {
      Object.keys(lastInteractionAt).forEach((key) => {
        lastInteractionAt[key] = 0;
      });
      wasHandDragging = false;
    },
  };
}
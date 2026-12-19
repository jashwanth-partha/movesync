export function getMotionScale(reducedMotion) {
  return reducedMotion ? 0.12 : 1;
}

export function isCooldownReady(lastUsedAt, currentTime, cooldownSeconds) {
  return (
    !Number.isFinite(lastUsedAt) ||
    currentTime - lastUsedAt >= cooldownSeconds
  );
}

export function findNearestToy(origin, objects) {
  let nearest = null;
  let nearestDistanceSquared = Infinity;

  for (const object of objects) {
    if (object.userData.kind !== "toy") continue;

    const dx = object.position.x - origin.x;
    const dz = object.position.z - origin.z;
    const distanceSquared = dx * dx + dz * dz;

    if (distanceSquared < nearestDistanceSquared) {
      nearest = object;
      nearestDistanceSquared = distanceSquared;
    }
  }

  return nearest;
}

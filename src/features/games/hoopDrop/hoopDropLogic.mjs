export const HOOP_DROP_GAME_ID = "hoop-drop";
export const HOOP_DROP_DURATION_SECONDS = 45;
export const HOOP_INNER_RADIUS = 0.75;
export const HOOP_REST_HEIGHT = 0.4;

export const HOOP_SPOTS = Object.freeze([
  Object.freeze({ x: -3.4, z: 1.9 }),
  Object.freeze({ x: 0, z: -2.35 }),
  Object.freeze({ x: 3.4, z: 1.9 }),
]);

export const HOOP_RESPAWN_SPOTS = Object.freeze([
  Object.freeze({ x: -4.5, z: -3 }),
  Object.freeze({ x: 4.5, z: -3 }),
  Object.freeze({ x: 0, z: 3 }),
]);

export function isInsideHoop(position, spot, toyRadius = 0.38) {
  if (
    !position ||
    !spot ||
    !Number.isFinite(position.x) ||
    !Number.isFinite(position.z) ||
    !Number.isFinite(spot.x) ||
    !Number.isFinite(spot.z) ||
    !Number.isFinite(toyRadius)
  ) {
    return false;
  }

  const availableRadius = HOOP_INNER_RADIUS - toyRadius;
  if (availableRadius < 0) return false;

  const dx = position.x - spot.x;
  const dz = position.z - spot.z;
  return dx * dx + dz * dz <= availableRadius * availableRadius;
}

export function getNextHoopSpotIndex(currentIndex) {
  if (!Number.isInteger(currentIndex)) return 0;
  return (currentIndex + 1 + HOOP_SPOTS.length) % HOOP_SPOTS.length;
}

export function getRemainingRoundSeconds(elapsed) {
  if (!Number.isFinite(elapsed)) return HOOP_DROP_DURATION_SECONDS;
  return Math.max(
    0,
    Math.ceil(HOOP_DROP_DURATION_SECONDS - Math.max(0, elapsed)),
  );
}

export function isHoopDropRoundOver(elapsed) {
  return Number.isFinite(elapsed) && elapsed >= HOOP_DROP_DURATION_SECONDS;
}

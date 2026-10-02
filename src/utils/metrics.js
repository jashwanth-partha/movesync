export function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

export function distance(a, b) {
  return Math.sqrt(
    Math.pow(a.x - b.x, 2) +
    Math.pow(a.y - b.y, 2)
  );
}

export function accuracyFromDistance(distanceValue, maxDistance = 0.28) {
  return clamp(
    Math.round((1 - distanceValue / maxDistance) * 100),
    0,
    100
  );
}

export function calculateTaskScore({
  accuracy,
  duration,
  errors,
}) {
  const accuracyScore = accuracy * 0.5;

  const speedScore =
    clamp(100 - Math.max(0, duration - 1) * 12, 0, 100) *
    0.3;

  const errorScore =
    clamp(100 - errors * 20, 0, 100) *
    0.2;

  return Math.round(
    accuracyScore +
    speedScore +
    errorScore
  );
}

export function formatDuration(seconds) {
  return `${seconds.toFixed(1)}s`;
}

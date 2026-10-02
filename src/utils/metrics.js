export function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

export function distance(a, b) {
  return Math.sqrt(
    Math.pow(a.x - b.x, 2) +
    Math.pow(a.y - b.y, 2)
  );
}

export function mean(values) {
  if (!values.length) return 0;

  return (
    values.reduce((sum, value) => sum + value, 0) /
    values.length
  );
}

export function standardDeviation(values) {
  if (values.length < 2) return 0;

  const average = mean(values);

  const variance =
    values.reduce(
      (sum, value) =>
        sum + Math.pow(value - average, 2),
      0
    ) / values.length;

  return Math.sqrt(variance);
}

export function accuracyFromTargetDistance(
  averageDistance,
  targetRadius
) {
  const maximumUsefulDistance =
    targetRadius * 1.5;

  return clamp(
    Math.round(
      (1 -
        averageDistance /
          maximumUsefulDistance) *
        100
    ),
    0,
    100
  );
}

export function calculateStability(
  positions
) {
  if (positions.length < 3) {
    return 0;
  }

  const xValues = positions.map(
    (point) => point.x
  );

  const yValues = positions.map(
    (point) => point.y
  );

  const xJitter =
    standardDeviation(xValues);

  const yJitter =
    standardDeviation(yValues);

  const totalJitter = Math.sqrt(
    xJitter * xJitter +
      yJitter * yJitter
  );

  return clamp(
    Math.round(
      (1 -
        totalJitter /
          0.035) *
        100
    ),
    0,
    100
  );
}

export function calculateControl({
  start,
  end,
  pathLength,
  targetX,
  lateralSamples,
}) {
  if (!start || !end || !pathLength) {
    return 0;
  }

  const verticalProgress = Math.max(
    0,
    start.y - end.y
  );

  const straightness = clamp(
    verticalProgress /
      pathLength,
    0,
    1
  );

  const averageLateralError =
    lateralSamples.length
      ? mean(lateralSamples)
      : Math.abs(end.x - targetX);

  const lateralControl = clamp(
    1 -
      averageLateralError /
        0.15,
    0,
    1
  );

  return Math.round(
    (straightness * 0.65 +
      lateralControl * 0.35) *
      100
  );
}

export function calculateSpeed(
  seconds
) {
  /*
   * Speed is NOT part of accuracy.
   * It only affects the final task score.
   *
   * Ideal movement window:
   * 1.5s - 3.0s
   */
  if (
    seconds >= 1.5 &&
    seconds <= 3.0
  ) {
    return 100;
  }

  if (seconds < 1.5) {
    return clamp(
      Math.round(
        (seconds / 1.5) *
          100
      ),
      0,
      100
    );
  }

  return clamp(
    Math.round(
      100 -
        ((seconds - 3.0) /
          3.0) *
          100
    ),
    0,
    100
  );
}

export function calculateTaskMetrics({
  targetDistances,
  holdPositions,
  start,
  end,
  pathLength,
  targetX,
  lateralSamples,
  duration,
  errors,
  targetRadius,
}) {
  const averageDistance =
    targetDistances.length
      ? mean(targetDistances)
      : targetRadius * 2;

  const precision =
    accuracyFromTargetDistance(
      averageDistance,
      targetRadius
    );

  const stability =
    calculateStability(
      holdPositions
    );

  const control =
    calculateControl({
      start,
      end,
      pathLength,
      targetX,
      lateralSamples,
    });

  const speed =
    calculateSpeed(duration);

  /*
   * Accuracy intentionally excludes
   * speed and errors.
   *
   * This answers:
   * "How accurately was the movement
   * performed?"
   */
  const accuracy = Math.round(
    precision * 0.60 +
      stability * 0.25 +
      control * 0.15
  );

  /*
   * Final score combines movement
   * quality + speed, then applies
   * a small error penalty.
   */
  const rawScore =
    precision * 0.40 +
    stability * 0.25 +
    control * 0.20 +
    speed * 0.15;

  const errorPenalty =
    errors * 5;

  const score = clamp(
    Math.round(
      rawScore -
        errorPenalty
    ),
    0,
    100
  );

  return {
    accuracy,
    precision,
    stability,
    control,
    speed,
    errors,
    score,
    averageTargetDistance:
      Number(
        averageDistance.toFixed(4)
      ),
  };
}

export function formatDuration(
  seconds
) {
  return `${seconds.toFixed(1)}s`;
}

export function accuracyFromDistance(
  distanceValue,
  maxDistance = 0.30
) {
  return clamp(
    Math.round(
      (1 - distanceValue / maxDistance) * 100
    ),
    0,
    100
  );
}

export function clamp(value, min, max) {
  return Math.min(
    Math.max(value, min),
    max
  );
}

export function distance(a, b) {
  return Math.sqrt(
    Math.pow(a.x - b.x, 2) +
      Math.pow(a.y - b.y, 2)
  );
}

export function mean(values) {
  if (!values.length) {
    return 0;
  }

  return (
    values.reduce(
      (sum, value) =>
        sum + value,
      0
    ) / values.length
  );
}

export function standardDeviation(
  values
) {
  if (values.length < 2) {
    return 0;
  }

  const average =
    mean(values);

  const variance =
    mean(
      values.map(
        (value) =>
          Math.pow(
            value - average,
            2
          )
      )
    );

  return Math.sqrt(
    variance
  );
}

function scoreFromDistance(
  averageDistance,
  targetRadius
) {
  const usefulRange =
    targetRadius * 1.8;

  return clamp(
    Math.round(
      (1 -
        averageDistance /
          usefulRange) *
        100
    ),
    0,
    100
  );
}

function scoreStability(
  holdPositions
) {
  if (
    holdPositions.length < 3
  ) {
    return 70;
  }

  const center = {
    x: mean(
      holdPositions.map(
        (point) =>
          point.x
      )
    ),

    y: mean(
      holdPositions.map(
        (point) =>
          point.y
      )
    ),
  };

  const deviations =
    holdPositions.map(
      (point) =>
        distance(
          point,
          center
        )
    );

  const jitter =
    mean(deviations);

  return clamp(
    Math.round(
      (1 -
        jitter / 0.035) *
        100
    ),
    0,
    100
  );
}

function scoreControl({
  start,
  end,
  directDistance,
  pathLength,
}) {
  if (
    !start ||
    !end ||
    directDistance < 0.001
  ) {
    return 0;
  }

  const straightness =
    clamp(
      directDistance /
        Math.max(
          pathLength,
          directDistance
        ),
      0,
      1
    );

  const completionProgress =
    clamp(
      distance(
        start,
        end
      ) /
        directDistance,
      0,
      1
    );

  return clamp(
    Math.round(
      (straightness * 0.65 +
        completionProgress *
          0.35) *
        100
    ),
    0,
    100
  );
}

function scoreSpeed(seconds) {
  /*
   * Speed contributes only a small
   * amount to the final score.
   *
   * The objective is controlled
   * movement, not rushing.
   */
  if (
    seconds >= 1.2 &&
    seconds <= 3.5
  ) {
    return 100;
  }

  if (seconds < 1.2) {
    return clamp(
      Math.round(
        (seconds / 1.2) *
          100
      ),
      0,
      100
    );
  }

  return clamp(
    Math.round(
      100 -
        ((seconds - 3.5) /
          3.5) *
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
  directDistance,
  pathLength,
  duration,
  errors,
  targetRadius,
}) {
  const averageDistance =
    targetDistances.length
      ? mean(
          targetDistances
        )
      : targetRadius * 1.8;

  const precision =
    scoreFromDistance(
      averageDistance,
      targetRadius
    );

  const stability =
    scoreStability(
      holdPositions
    );

  const control =
    scoreControl({
      start,
      end,
      directDistance,
      pathLength,
    });

  const speed =
    scoreSpeed(
      duration
    );

  /*
   * ACCURACY answers:
   * "How well was the movement
   * performed?"
   *
   * It does not directly depend
   * on speed or error count.
   */
  const accuracy = clamp(
    Math.round(
      precision * 0.65 +
        stability * 0.20 +
        control * 0.15
    ),
    0,
    100
  );

  /*
   * FINAL SCORE:
   * movement precision
   * + stability
   * + control
   * + a small speed component
   * - error penalty
   */
  const rawScore =
    precision * 0.45 +
    stability * 0.25 +
    control * 0.20 +
    speed * 0.10;

  const errorPenalty =
    errors * 3;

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
        averageDistance.toFixed(
          4
        )
      ),
  };
}

export function formatDuration(
  seconds
) {
  return `${seconds.toFixed(
    1
  )}s`;
}

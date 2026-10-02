import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  FilesetResolver,
  HandLandmarker,
} from "@mediapipe/tasks-vision";

import {
  TRAINING_CHALLENGES,
} from "../../data/challenges";

import {
  calculateTaskMetrics,
  clamp,
  distance,
  formatDuration,
  mean,
} from "../../utils/metrics";

const WASM_URL =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.0.1/wasm";

const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

const CALIBRATION_MS = 1200;

const HOLD_MS = 650;

const TARGET_RADIUS = 0.115;

const FRAME_INTERVAL = 50;

const MIN_MOVE = 0.10;

const MAX_CALIBRATION_RANGE =
  0.075;

const SMOOTH_ALPHA = 0.32;

function getHandCenter(hand) {
  const indexes = [
    0,
    5,
    9,
    13,
    17,
  ];

  const points =
    indexes
      .map(
        (index) =>
          hand?.[index]
      )
      .filter(Boolean);

  if (!points.length) {
    return null;
  }

  return {
    x: mean(
      points.map(
        (point) =>
          point.x
      )
    ),

    y: mean(
      points.map(
        (point) =>
          point.y
      )
    ),
  };
}

function getWrist(hand) {
  if (
    !hand ||
    !hand[0]
  ) {
    return null;
  }

  return {
    x: hand[0].x,
    y: hand[0].y,
  };
}

function handednessName(
  result,
  index
) {
  return (
    result
      ?.handednesses?.[
        index
      ]?.[0]
      ?.categoryName
      ?.toLowerCase() ||
    ""
  );
}

function selectSingleHand(
  result,
  preferred
) {
  const hands =
    result?.landmarks ||
    [];

  if (!hands.length) {
    return null;
  }

  /*
   * With exactly one visible
   * hand we deliberately use it.
   *
   * This prevents webcam mirror /
   * handedness conventions from
   * making single-hand challenges
   * fail unnecessarily.
   */
  if (hands.length === 1) {
    return {
      landmarks: hands[0],
      index: 0,
    };
  }

  const preferredIndex =
    result.handednesses?.findIndex(
      (categories) =>
        categories?.[0]
          ?.categoryName
          ?.toLowerCase() ===
        preferred
    );

  if (
    preferredIndex != null &&
    preferredIndex >= 0
  ) {
    return {
      landmarks:
        hands[
          preferredIndex
        ],
      index:
        preferredIndex,
    };
  }

  /*
   * Fallback: choose the largest
   * visible hand.
   */
  let bestIndex = 0;
  let bestSize = -1;

  hands.forEach(
    (hand, index) => {
      const wrist =
        getWrist(hand);

      const middle =
        hand[9];

      if (!wrist || !middle) {
        return;
      }

      const size =
        distance(
          wrist,
          middle
        );

      if (
        size > bestSize
      ) {
        bestSize = size;
        bestIndex =
          index;
      }
    }
  );

  return {
    landmarks:
      hands[bestIndex],
    index: bestIndex,
  };
}

function sortTwoHands(
  result
) {
  const hands =
    result?.landmarks ||
    [];

  if (
    hands.length < 2
  ) {
    return [];
  }

  return hands
    .slice(0, 2)
    .sort(
      (a, b) =>
        getWrist(a).x -
        getWrist(b).x
    );
}

export default function TrainingSession({
  onComplete,
  onExit,
}) {
  const [taskIndex, setTaskIndex] =
    useState(0);

  const [phase, setPhase] =
    useState("waiting");

  const [cameraState, setCameraState] =
    useState("idle");

  const [status, setStatus] =
    useState(
      "Enable the camera to begin."
    );

  const [handCount, setHandCount] =
    useState(0);

  const [accuracy, setAccuracy] =
    useState(0);

  const [precision, setPrecision] =
    useState(0);

  const [stability, setStability] =
    useState(0);

  const [control, setControl] =
    useState(0);

  const [speed, setSpeed] =
    useState(0);

  const [score, setScore] =
    useState(0);

  const [elapsed, setElapsed] =
    useState(0);

  const [errors, setErrors] =
    useState(0);

  const [holdProgress, setHoldProgress] =
    useState(0);

  const [targets, setTargets] =
    useState([]);

  const [debugError, setDebugError] =
    useState("");

  const videoRef =
    useRef(null);

  const canvasRef =
    useRef(null);

  const streamRef =
    useRef(null);

  const landmarkerRef =
    useRef(null);

  const animationRef =
    useRef(null);

  const timerRef =
    useRef(null);

  const taskIndexRef =
    useRef(0);

  const phaseRef =
    useRef("waiting");

  const targetRef =
    useRef([]);

  const calibrationSamplesRef =
    useRef([]);

  const calibrationStartRef =
    useRef(0);

  const startPointsRef =
    useRef([]);

  const lastPointRef =
    useRef(null);

  const smoothPointRef =
    useRef(null);

  const pathLengthRef =
    useRef(0);

  const directDistanceRef =
    useRef(0);

  const holdStartRef =
    useRef(0);

  const movementStartRef =
    useRef(0);

  const taskStartRef =
    useRef(0);

  const lastDetectionRef =
    useRef(0);

  const lastVideoTimeRef =
    useRef(-1);

  const targetDistancesRef =
    useRef([]);

  const holdPositionsRef =
    useRef([]);

  const errorsRef =
    useRef(0);

  const holdAttemptRef =
    useRef(false);

  const errorCooldownRef =
    useRef(0);

  const finishingRef =
    useRef(false);

  const sessionStartedRef =
    useRef(0);

  const sessionResultsRef =
    useRef([]);

  const targetReachedRef =
    useRef(false);

  const currentTask =
    TRAINING_CHALLENGES[
      taskIndex
    ];

  useEffect(() => {
    return () => {
      stopEverything();
    };
  }, []);

  const currentPhase =
    (value) => {
      phaseRef.current =
        value;

      setPhase(value);
    };

  const stopEverything = () => {
    if (
      animationRef.current
    ) {
      cancelAnimationFrame(
        animationRef.current
      );

      animationRef.current =
        null;
    }

    if (
      timerRef.current
    ) {
      clearInterval(
        timerRef.current
      );

      timerRef.current =
        null;
    }

    if (
      streamRef.current
    ) {
      streamRef.current
        .getTracks()
        .forEach(
          (track) =>
            track.stop()
        );

      streamRef.current =
        null;
    }

    if (
      landmarkerRef.current
    ) {
      try {
        landmarkerRef.current.close();
      } catch {
        // cleanup
      }

      landmarkerRef.current =
        null;
    }

    if (
      videoRef.current
    ) {
      videoRef.current.srcObject =
        null;
    }
  };

  const resetTaskRefs =
    (index) => {
      taskIndexRef.current =
        index;

      calibrationSamplesRef.current =
        [];

      calibrationStartRef.current =
        0;

      startPointsRef.current =
        [];

      lastPointRef.current =
        null;

      smoothPointRef.current =
        null;

      pathLengthRef.current =
        0;

      directDistanceRef.current =
        0;

      holdStartRef.current =
        0;

      movementStartRef.current =
        0;

      taskStartRef.current =
        0;

      lastVideoTimeRef.current =
        -1;

      targetDistancesRef.current =
        [];

      holdPositionsRef.current =
        [];

      errorsRef.current =
        0;

      holdAttemptRef.current =
        false;

      errorCooldownRef.current =
        0;

      finishingRef.current =
        false;

      targetReachedRef.current =
        false;

      targetRef.current =
        [];

      setTargets([]);
      setAccuracy(0);
      setPrecision(0);
      setStability(0);
      setControl(0);
      setSpeed(0);
      setScore(0);
      setElapsed(0);
      setErrors(0);
      setHoldProgress(0);

      currentPhase(
        "waiting"
      );
    };

  const createTargets =
    (points, task) => {
      if (
        task.type ===
          "raise" ||
        task.type ===
          "target-right" ||
        task.type ===
          "target-left"
      ) {
        const start =
          points[0];

        let target;

        if (
          task.type ===
          "raise"
        ) {
          target = {
            x: clamp(
              start.x,
              0.15,
              0.85
            ),

            y: clamp(
              start.y -
                0.20,
              0.12,
              0.72
            ),
          };
        }

        if (
          task.type ===
          "target-right"
        ) {
          target = {
            x: clamp(
              start.x +
                0.24,
              0.12,
              0.88
            ),

            y: clamp(
              start.y,
              0.18,
              0.80
            ),
          };
        }

        if (
          task.type ===
          "target-left"
        ) {
          target = {
            x: clamp(
              start.x -
                0.24,
              0.12,
              0.88
            ),

            y: clamp(
              start.y,
              0.18,
              0.80
            ),
          };
        }

        targetRef.current =
          [target];

        setTargets([
          target,
        ]);

        return;
      }

      if (
        task.type ===
        "both-raise"
      ) {
        const first =
          points[0];

        const second =
          points[1];

        const created = [
          {
            x: clamp(
              first.x,
              0.10,
              0.90
            ),

            y: clamp(
              first.y -
                0.20,
              0.12,
              0.72
            ),
          },

          {
            x: clamp(
              second.x,
              0.10,
              0.90
            ),

            y: clamp(
              second.y -
                0.20,
              0.12,
              0.72
            ),
          },
        ];

        targetRef.current =
          created;

        setTargets(
          created
        );
      }
    };

  const drawHands =
    (
      hands,
      canvas,
      ctx
    ) => {
      ctx.clearRect(
        0,
        0,
        canvas.width,
        canvas.height
      );

      if (
        !hands?.length
      ) {
        return;
      }

      const connections = [
        [0, 1],
        [1, 2],
        [2, 3],
        [3, 4],
        [0, 5],
        [5, 6],
        [6, 7],
        [7, 8],
        [5, 9],
        [9, 10],
        [10, 11],
        [11, 12],
        [9, 13],
        [13, 14],
        [14, 15],
        [15, 16],
        [13, 17],
        [0, 17],
        [17, 18],
        [18, 19],
        [19, 20],
      ];

      hands.forEach(
        (
          hand,
          index
        ) => {
          const selected =
            currentPhaseRef.current ===
              "holding" ||
            currentPhaseRef.current ===
              "success";

          const points =
            hand.map(
              (landmark) => ({
                x:
                  landmark.x *
                  canvas.width,

                y:
                  landmark.y *
                  canvas.height,
              })
            );

          ctx.strokeStyle =
            selected
              ? "#73ff9d"
              : index === 0
              ? "rgba(255,255,255,0.92)"
              : "rgba(255,255,255,0.58)";

          ctx.lineWidth =
            selected ? 4 : 3;

          connections.forEach(
            ([a, b]) => {
              if (
                !points[a] ||
                !points[b]
              ) {
                return;
              }

              ctx.beginPath();

              ctx.moveTo(
                points[a].x,
                points[a].y
              );

              ctx.lineTo(
                points[b].x,
                points[b].y
              );

              ctx.stroke();
            }
          );

          ctx.fillStyle =
            selected
              ? "#73ff9d"
              : "#ffffff";

          points.forEach(
            (point) => {
              ctx.beginPath();

              ctx.arc(
                point.x,
                point.y,
                selected
                  ? 5
                  : 4,
                0,
                Math.PI * 2
              );

              ctx.fill();
            }
          );
        }
      );
    };

  /*
   * Separate ref because the animation
   * loop must NEVER depend on React
   * state that may be one render behind.
   */
  const currentPhaseRef =
    useRef("waiting");

  const setCurrentPhase =
    (value) => {
      currentPhaseRef.current =
        value;

      phaseRef.current =
        value;

      setPhase(value);
    };

  const finishCurrentTask =
    () => {
      if (
        finishingRef.current
      ) {
        return;
      }

      finishingRef.current =
        true;

      const duration =
        Math.max(
          0.1,
          (performance.now() -
            movementStartRef.current) /
            1000
        );

      const start =
        startPointsRef.current[0];

      const end =
        lastPointRef.current;

      const metrics =
        calculateTaskMetrics({
          targetDistances:
            targetDistancesRef.current,

          holdPositions:
            holdPositionsRef.current,

          start,

          end,

          directDistance:
            directDistanceRef.current,

          pathLength:
            pathLengthRef.current,

          duration,

          errors:
            errorsRef.current,

          targetRadius:
            TARGET_RADIUS,
        });

      setAccuracy(
        metrics.accuracy
      );

      setPrecision(
        metrics.precision
      );

      setStability(
        metrics.stability
      );

      setControl(
        metrics.control
      );

      setSpeed(
        metrics.speed
      );

      setScore(
        metrics.score
      );

      setCurrentPhase(
        "success"
      );

      setStatus(
        "Challenge complete ✓"
      );

      const result = {
        taskId:
          currentTask.id,

        taskName:
          currentTask.name,

        hand:
          currentTask.hand,

        type:
          currentTask.type,

        duration:
          Number(
            duration.toFixed(
              2
            )
          ),

        accuracy:
          metrics.accuracy,

        precision:
          metrics.precision,

        stability:
          metrics.stability,

        control:
          metrics.control,

        speed:
          metrics.speed,

        errors:
          metrics.errors,

        attempts:
          Math.max(
            1,
            metrics.errors +
              1
          ),

        score:
          metrics.score,

        averageTargetDistance:
          metrics.averageTargetDistance,

        completed:
          true,

        timestamp:
          new Date().toISOString(),
      };

      const nextResults = [
        ...sessionResultsRef.current,
        result,
      ];

      sessionResultsRef.current =
        nextResults;

      setTimeout(
        () => {
          const nextIndex =
            taskIndexRef.current +
            1;

          if (
            nextIndex >=
            TRAINING_CHALLENGES.length
          ) {
            const totalSessionTime =
              (performance.now() -
                sessionStartedRef.current) /
              1000;

            const overallScore =
              Math.round(
                mean(
                  nextResults.map(
                    (item) =>
                      item.score
                  )
                )
              );

            const averageAccuracy =
              Math.round(
                mean(
                  nextResults.map(
                    (item) =>
                      item.accuracy
                  )
                )
              );

            const averageTime =
              mean(
                nextResults.map(
                  (item) =>
                    item.duration
                )
              );

            const totalErrors =
              nextResults.reduce(
                (
                  sum,
                  item
                ) =>
                  sum +
                  item.errors,
                0
              );

            stopEverything();

            onComplete({
              sessionId:
                Date.now(),

              date:
                new Date().toISOString(),

              duration:
                totalSessionTime,

              overallScore,

              averageAccuracy,

              averageTime,

              totalErrors,

              tasks:
                nextResults,
            });

            return;
          }

          resetTaskRefs(
            nextIndex
          );

          setTaskIndex(
            nextIndex
          );

          setStatus(
            TRAINING_CHALLENGES[
              nextIndex
            ].instruction
          );
        },
        850
      );
    };

  const beginCalibration =
    (
      timestamp,
      points,
      task
    ) => {
      if (
        !calibrationStartRef.current
      ) {
        calibrationStartRef.current =
          timestamp;

        calibrationSamplesRef.current =
          [];

        setCurrentPhase(
          "calibrating"
        );

        setStatus(
          task.type ===
            "both-raise"
            ? "Keep both hands still for calibration..."
            : "Keep your hand still for calibration..."
        );
      }

      calibrationSamplesRef.current.push(
        points
      );

      const samples =
        calibrationSamplesRef.current;

      const flat =
        samples.flat();

      if (
        samples.length >=
        12
      ) {
        const xs =
          flat.map(
            (point) =>
              point.x
          );

        const ys =
          flat.map(
            (point) =>
              point.y
          );

        const range =
          Math.max(
            Math.max(
              ...xs
            ) -
              Math.min(
                ...xs
              ),

            Math.max(
              ...ys
            ) -
              Math.min(
                ...ys
              )
          );

        if (
          range >
          MAX_CALIBRATION_RANGE
        ) {
          calibrationSamplesRef.current =
            [];

          calibrationStartRef.current =
            timestamp;

          setStatus(
            "Too much movement. Keep your hand still..."
          );

          return;
        }
      }

      const stableTime =
        timestamp -
        calibrationStartRef.current;

      if (
        stableTime >=
          CALIBRATION_MS &&
        samples.length >=
          20
      ) {
        const count =
          points.length;

        const starts =
          Array.from(
            {
              length:
                count,
            },
            (_, pointIndex) =>
              ({
                x: mean(
                  samples.map(
                    (sample) =>
                      sample[
                        pointIndex
                      ]?.x ??
                      0
                  )
                ),

                y: mean(
                  samples.map(
                    (sample) =>
                      sample[
                        pointIndex
                      ]?.y ??
                      0
                  )
                ),
              })
          );

        startPointsRef.current =
          starts;

        lastPointRef.current =
          starts[0];

        createTargets(
          starts,
          task
        );

        if (
          task.type ===
          "both-raise"
        ) {
          directDistanceRef.current =
            distance(
              starts[0],
              targetRef.current[0]
            ) +
            distance(
              starts[1],
              targetRef.current[1]
            );
        } else {
          directDistanceRef.current =
            distance(
              starts[0],
              targetRef.current[0]
            );
        }

        pathLengthRef.current =
          0;

        targetDistancesRef.current =
          [];

        holdPositionsRef.current =
          [];

        errorsRef.current =
          0;

        holdAttemptRef.current =
          false;

        errorCooldownRef.current =
          0;

        movementStartRef.current =
          timestamp;

        taskStartRef.current =
          timestamp;

        setErrors(0);
        setElapsed(0);

        setCurrentPhase(
          "moving"
        );

        setStatus(
          task.instruction
        );
      }
    };

  const processFrame =
    (timestamp) => {
      const video =
        videoRef.current;

      const canvas =
        canvasRef.current;

      const landmarker =
        landmarkerRef.current;

      if (
        !video ||
        !canvas ||
        !landmarker ||
        video.readyState < 2
      ) {
        animationRef.current =
          requestAnimationFrame(
            processFrame
          );

        return;
      }

      if (
        timestamp -
          lastDetectionRef.current <
        FRAME_INTERVAL
      ) {
        animationRef.current =
          requestAnimationFrame(
            processFrame
          );

        return;
      }

      if (
        video.currentTime ===
        lastVideoTimeRef.current
      ) {
        animationRef.current =
          requestAnimationFrame(
            processFrame
          );

        return;
      }

      lastDetectionRef.current =
        timestamp;

      lastVideoTimeRef.current =
        video.currentTime;

      const task =
        TRAINING_CHALLENGES[
          taskIndexRef.current
        ];

      try {
        const result =
          landmarker.detectForVideo(
            video,
            timestamp
          );

        const hands =
          result.landmarks ||
          [];

        setHandCount(
          hands.length
        );

        const ctx =
          canvas.getContext(
            "2d"
          );

        canvas.width =
          video.videoWidth ||
          640;

        canvas.height =
          video.videoHeight ||
          480;

        drawHands(
          hands,
          canvas,
          ctx
        );

        let workingPoints =
          [];

        if (
          task.type ===
          "both-raise"
        ) {
          const sorted =
            sortTwoHands(
              result
            );

          if (
            sorted.length >= 2
          ) {
            workingPoints =
              sorted
                .map(
                  getWrist
                )
                .filter(Boolean);
          }
        } else {
          const selected =
            selectSingleHand(
              result,
              task.hand
            );

          if (
            selected
          ) {
            const point =
              getHandCenter(
                selected.landmarks
              );

            if (point) {
              workingPoints =
                [point];
            }
          }
        }

        if (
          !workingPoints.length ||
          workingPoints.length <
            (
              task.type ===
              "both-raise"
                ? 2
                : 1
            )
        ) {
          setStatus(
            task.type ===
              "both-raise"
              ? "Show BOTH hands clearly to the camera."
              : `Show your ${task.hand.toUpperCase()} hand clearly to the camera.`
          );

          setAccuracy(0);
          setHoldProgress(0);

          holdStartRef.current =
            0;

          animationRef.current =
            requestAnimationFrame(
              processFrame
            );

          return;
        }

        /*
         * Smooth the first hand.
         * For two-hand tasks each point
         * is already stable enough at the
         * wrist level.
         */
        if (
          workingPoints.length ===
          1
        ) {
          const previous =
            smoothPointRef.current;

          const point =
            previous
              ? {
                  x:
                    previous.x +
                    (workingPoints[0].x -
                      previous.x) *
                      SMOOTH_ALPHA,

                  y:
                    previous.y +
                    (workingPoints[0].y -
                      previous.y) *
                      SMOOTH_ALPHA,
                }
              : {
                  ...workingPoints[0],
                };

          smoothPointRef.current =
            point;

          workingPoints =
            [point];
        }

        if (
          phaseRef.current ===
          "waiting"
        ) {
          beginCalibration(
            timestamp,
            workingPoints,
            task
          );

          animationRef.current =
            requestAnimationFrame(
              processFrame
            );

          return;
        }

        if (
          phaseRef.current ===
          "calibrating"
        ) {
          beginCalibration(
            timestamp,
            workingPoints,
            task
          );

          animationRef.current =
            requestAnimationFrame(
              processFrame
            );

          return;
        }

        if (
          phaseRef.current ===
          "success"
        ) {
          animationRef.current =
            requestAnimationFrame(
              processFrame
            );

          return;
        }

        const targetsNow =
          targetRef.current;

        if (
          !targetsNow.length
        ) {
          animationRef.current =
            requestAnimationFrame(
              processFrame
            );

          return;
        }

        /*
         * Movement path.
         */
        const point =
          workingPoints[0];

        if (
          lastPointRef.current &&
          workingPoints.length ===
            1
        ) {
          pathLengthRef.current +=
            distance(
              lastPointRef.current,
              point
            );
        }

        if (
          workingPoints.length ===
          1
        ) {
          lastPointRef.current =
            point;
        }

        let inTarget = false;

        let minimumDistance =
          Infinity;

        if (
          task.type ===
          "both-raise"
        ) {
          const distances =
            workingPoints.map(
              (
                current,
                index
              ) =>
                distance(
                  current,
                  targetsNow[
                    index
                  ]
                )
            );

          minimumDistance =
            mean(
              distances
            );

          const moved =
            workingPoints.every(
              (
                current,
                index
              ) =>
                current.y <
                  startPointsRef.current[
                    index
                  ].y -
                    MIN_MOVE
            );

          inTarget =
            distances.every(
              (value) =>
                value <=
                TARGET_RADIUS
            ) && moved;
        } else {
          minimumDistance =
            distance(
              point,
              targetsNow[0]
            );

          const movedCorrectly =
            task.type ===
            "raise"
              ? point.y <
                startPointsRef.current[0]
                  .y -
                  MIN_MOVE
              : true;

          inTarget =
            minimumDistance <=
              TARGET_RADIUS &&
            movedCorrectly;
        }

        const accuracyNow =
          clamp(
            Math.round(
              (1 -
                minimumDistance /
                  (TARGET_RADIUS *
                    1.8)) *
                100
            ),
            0,
            100
          );

        setAccuracy(
          accuracyNow
        );

        /*
         * Start recording close target
         * precision before the hold.
         */
        if (
          minimumDistance <=
          TARGET_RADIUS * 1.8
        ) {
          if (
            task.type ===
            "both-raise"
          ) {
            targetDistancesRef.current.push(
              minimumDistance
            );
          } else {
            targetDistancesRef.current.push(
              minimumDistance
            );
          }
        }

        if (inTarget) {
          holdAttemptRef.current =
            true;

          holdPositionsRef.current.push(
            {
              ...point,
            }
          );

          if (
            !holdStartRef.current
          ) {
            holdStartRef.current =
              timestamp;

            setCurrentPhase(
              "holding"
            );
          }

          const held =
            timestamp -
            holdStartRef.current;

          const progress =
            clamp(
              (held /
                HOLD_MS) *
                100,
              0,
              100
            );

          setHoldProgress(
            progress
          );

          setStatus(
            progress >= 100
              ? "Perfect!"
              : "Hold steady..."
          );

          if (
            held >=
            HOLD_MS
          ) {
            finishCurrentTask();
          }
        } else {
          if (
            holdAttemptRef.current &&
            holdStartRef.current &&
            timestamp -
              errorCooldownRef.current >
              1200
          ) {
            errorsRef.current +=
              1;

            setErrors(
              errorsRef.current
            );

            errorCooldownRef.current =
              timestamp;

            holdAttemptRef.current =
              false;
          }

          holdStartRef.current =
            0;

          setHoldProgress(
            0
          );

          setCurrentPhase(
            "moving"
          );

          if (
            accuracyNow >=
            75
          ) {
            setStatus(
              "Almost there — center your hand in the target."
            );
          } else {
            setStatus(
              task.instruction
            );
          }
        }

        if (
          movementStartRef.current
        ) {
          setElapsed(
            (timestamp -
              movementStartRef.current) /
              1000
          );
        }
      } catch (error) {
        console.error(
          "MoveSync tracking error:",
          error
        );

        setDebugError(
          error?.message ||
            String(error)
        );

        stopEverything();

        setCameraState(
          "error"
        );

        return;
      }

      animationRef.current =
        requestAnimationFrame(
          processFrame
        );
    };

  const startCamera =
    async () => {
      try {
        setCameraState(
          "loading"
        );

        setDebugError("");

        setStatus(
          "Requesting camera access..."
        );

        const stream =
          await navigator.mediaDevices.getUserMedia(
            {
              video: {
                facingMode:
                  "user",

                width: {
                  ideal: 1280,
                },

                height: {
                  ideal: 720,
                },

                frameRate: {
                  ideal: 30,
                },
              },

              audio: false,
            }
          );

        streamRef.current =
          stream;

        setStatus(
          "Camera connected. Loading hand tracking..."
        );

        const vision =
          await FilesetResolver.forVisionTasks(
            WASM_URL
          );

        const landmarker =
          await HandLandmarker.createFromOptions(
            vision,
            {
              baseOptions: {
                modelAssetPath:
                  MODEL_URL,

                delegate:
                  "CPU",
              },

              runningMode:
                "VIDEO",

              numHands: 2,

              minHandDetectionConfidence:
                0.55,

              minHandPresenceConfidence:
                0.55,

              minTrackingConfidence:
                0.55,
            }
          );

        landmarkerRef.current =
          landmarker;

        const video =
          videoRef.current;

        video.srcObject =
          stream;

        await new Promise(
          (
            resolve,
            reject
          ) => {
            const timeout =
              setTimeout(
                () =>
                  reject(
                    new Error(
                      "Camera video did not start."
                    )
                  ),
                8000
              );

            video.onloadedmetadata =
              () => {
                clearTimeout(
                  timeout
                );

                resolve();
              };
          }
        );

        await video.play();

        sessionStartedRef.current =
          performance.now();

        sessionResultsRef.current =
          [];

        resetTaskRefs(
          0
        );

        setTaskIndex(0);

        setCameraState(
          "ready"
        );

        setStatus(
          TRAINING_CHALLENGES[0]
            .instruction
        );

        timerRef.current =
          window.setInterval(
            () => {
              if (
                movementStartRef.current &&
                (
                  phaseRef.current ===
                    "moving" ||
                  phaseRef.current ===
                    "holding"
                )
              ) {
                setElapsed(
                  (performance.now() -
                    movementStartRef.current) /
                    1000
                );
              }
            },
            100
          );

        animationRef.current =
          requestAnimationFrame(
            processFrame
          );
      } catch (error) {
        console.error(
          "MoveSync start error:",
          error
        );

        stopEverything();

        setCameraState(
          "error"
        );

        setDebugError(
          error?.message ||
            String(error)
        );

        if (
          error?.name ===
          "NotAllowedError"
        ) {
          setStatus(
            "Camera permission was blocked."
          );
        } else {
          setStatus(
            "MoveSync could not start hand tracking."
          );
        }
      }
    };

  const phaseLabel =
    phase === "calibrating"
      ? "CALIBRATING"
      : phase === "holding"
      ? "HOLD"
      : phase === "success"
      ? "COMPLETE"
      : "MOVE";

  const progress =
    (
      ((taskIndex + 1) /
        TRAINING_CHALLENGES.length) *
      100
    );

  return (
    <main className="training-shell">
      <section className="training-camera">
        <video
          ref={videoRef}
          className="training-video"
          muted
          playsInline
        />

        <canvas
          ref={canvasRef}
          className="training-canvas"
        />

        <div className="training-target-layer">
          {targets.map(
            (
              target,
              index
            ) => (
              <div
                key={`${target.x}-${target.y}-${index}`}
                className={`training-target ${
                  phase ===
                    "holding" ||
                  phase ===
                    "success"
                    ? "active"
                    : ""
                }`}
                style={{
                  left:
                    `${target.x * 100}%`,

                  top:
                    `${target.y * 100}%`,
                }}
              >
                <div />
                <span>
                  {index + 1}
                </span>
              </div>
            )
          )}
        </div>

        <div className="camera-topbar">
          <div className="training-brand">
            <div className="training-brand-mark">
              M
            </div>

            <strong>
              MoveSync
            </strong>
          </div>

          <div className="live-pill">
            <span
              className={
                cameraState ===
                "ready"
                  ? "live-dot"
                  : ""
              }
            />

            {cameraState ===
            "ready"
              ? "LIVE"
              : "CAMERA"}
          </div>
        </div>

        {cameraState ===
          "idle" && (
          <div className="training-camera-overlay">
            <div className="large-camera-icon">
              ◉
            </div>

            <p className="overlay-kicker">
              MoveSync Training
            </p>

            <h2>
              Ready to move?
            </h2>

            <p>
              Your camera is used to
              track hand movement
              directly in your browser.
            </p>

            <button
              className="training-primary"
              onClick={
                startCamera
              }
            >
              Enable Camera
            </button>
          </div>
        )}

        {cameraState ===
          "loading" && (
          <div className="training-camera-overlay">
            <div className="training-loader" />

            <p className="overlay-kicker">
              PREPARING
            </p>

            <h2>
              Setting up tracking
            </h2>

            <p>
              {status}
            </p>
          </div>
        )}

        {cameraState ===
          "error" && (
          <div className="training-camera-overlay">
            <div className="large-camera-icon">
              !
            </div>

            <p className="overlay-kicker">
              TRACKING ERROR
            </p>

            <h2>
              We couldn't start
            </h2>

            <p>
              {status}
            </p>

            {debugError && (
              <code className="debug-box">
                {debugError}
              </code>
            )}

            <button
              className="training-primary"
              onClick={
                startCamera
              }
            >
              Try Again
            </button>
          </div>
        )}

        {cameraState ===
          "ready" && (
          <div className="camera-bottom-hud">
            <div>
              <span>
                {currentTask.name}
              </span>

              <strong>
                {phaseLabel}
              </strong>
            </div>

            <div>
              <span>
                HANDS DETECTED
              </span>

              <strong>
                {handCount}
              </strong>
            </div>
          </div>
        )}
      </section>

      <aside className="training-sidebar">
        <div className="sidebar-scroll">
          <div className="training-sidebar-header">
            <div>
              <span>
                SESSION
              </span>

              <strong>
                {String(
                  taskIndex + 1
                ).padStart(
                  2,
                  "0"
                )}
                <em>
                  /05
                </em>
              </strong>
            </div>

            <button
              className="training-exit"
              onClick={() => {
                stopEverything();
                onExit();
              }}
            >
              Exit
            </button>
          </div>

          <div className="session-progress">
            <div>
              <span>
                Session progress
              </span>

              <span>
                {Math.round(
                  progress
                )}%
              </span>
            </div>

            <div className="session-progress-track">
              <div
                style={{
                  width:
                    `${progress}%`,
                }}
              />
            </div>
          </div>

          <section className="task-header">
            <span>
              CHALLENGE{" "}
              {String(
                currentTask.number
              ).padStart(
                2,
                "0"
              )}
            </span>

            <h1>
              {currentTask.name}
            </h1>

            <p>
              {currentTask.instruction}
            </p>
          </section>

          <div
            className={`status-card ${
              phase ===
                "holding" ||
              phase ===
                "success"
                ? "status-active"
                : ""
            }`}
          >
            <div className="status-card-top">
              <span>
                {phase ===
                "calibrating"
                  ? "CALIBRATION"
                  : "STATUS"}
              </span>

              <span>
                {phaseLabel}
              </span>
            </div>

            <strong>
              {phase ===
              "calibrating"
                ? "Stay still"
                : phase ===
                  "holding"
                ? "Hold steady"
                : phase ===
                  "success"
                ? "Complete"
                : "Ready"}
            </strong>

            <p>
              {status}
            </p>

            {phase ===
              "holding" && (
              <div className="hold-track">
                <div
                  style={{
                    width:
                      `${holdProgress}%`,
                  }}
                />
              </div>
            )}
          </div>

          <section className="live-metrics">
            <div className="metrics-heading">
              <span>
                LIVE METRICS
              </span>

              <span>
                Measured in session
              </span>
            </div>

            <div className="metric-item">
              <span>
                Accuracy
              </span>

              <strong>
                {accuracy}%
              </strong>
            </div>

            <div className="metric-item">
              <span>
                Precision
              </span>

              <strong>
                {precision}%
              </strong>
            </div>

            <div className="metric-item">
              <span>
                Stability
              </span>

              <strong>
                {stability}%
              </strong>
            </div>

            <div className="metric-item">
              <span>
                Control
              </span>

              <strong>
                {control}%
              </strong>
            </div>

            <div className="metric-item">
              <span>
                Speed
              </span>

              <strong>
                {speed}%
              </strong>
            </div>

            <div className="metric-item">
              <span>
                Score
              </span>

              <strong>
                {score}
              </strong>
            </div>
          </section>

          <section className="secondary-metrics">
            <div>
              <span>
                TIME
              </span>

              <strong>
                {formatDuration(
                  elapsed
                )}
              </strong>
            </div>

            <div>
              <span>
                ERRORS
              </span>

              <strong>
                {errors}
              </strong>
            </div>
          </section>

          <section className="task-list">
            <div className="task-list-heading">
              <span>
                SESSION TASKS
              </span>
            </div>

            {TRAINING_CHALLENGES.map(
              (
                item,
                index
              ) => (
                <div
                  key={item.id}
                  className={`task-list-item ${
                    index <
                    taskIndex
                      ? "done"
                      : index ===
                        taskIndex
                      ? "current"
                      : ""
                  }`}
                >
                  <span>
                    {index <
                    taskIndex
                      ? "✓"
                      : String(
                          index + 1
                        ).padStart(
                          2,
                          "0"
                        )}
                  </span>

                  <strong>
                    {item.name}
                  </strong>

                  {index ===
                    taskIndex && (
                    <em>
                      NOW
                    </em>
                  )}
                </div>
              )
            )}
          </section>
        </div>
      </aside>
    </main>
  );
}

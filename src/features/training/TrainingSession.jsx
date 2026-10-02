import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  FilesetResolver,
  HandLandmarker,
} from "@mediapipe/tasks-vision";

import { ACTIVE_CHALLENGES } from "../../data/challenges";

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

const HOLD_MS = 900;

const TARGET_RADIUS = 0.115;

const TARGET_DISTANCE = 0.28;

const FRAME_INTERVAL = 55;

const SMOOTHING_ALPHA = 0.35;

export default function TrainingSession({
  onComplete,
  onExit,
}) {
  const challenge =
    ACTIVE_CHALLENGES[0];

  const [cameraState, setCameraState] =
    useState("idle");

  const [phase, setPhase] =
    useState("waiting");

  const [status, setStatus] =
    useState(
      "Enable the camera to begin."
    );

  const [handDetected, setHandDetected] =
    useState(false);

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

  const [targetPosition, setTargetPosition] =
    useState(null);

  const [debugError, setDebugError] =
    useState("");

  const videoRef = useRef(null);

  const canvasRef = useRef(null);

  const streamRef = useRef(null);

  const landmarkerRef = useRef(null);

  const frameRef = useRef(null);

  const timerRef = useRef(null);

  const targetRef = useRef(null);

  const calibrationSamplesRef =
    useRef([]);

  const calibrationStartRef =
    useRef(0);

  const startPointRef =
    useRef(null);

  const lastPointRef =
    useRef(null);

  const smoothedPointRef =
    useRef(null);

  const holdStartRef =
    useRef(0);

  const movementStartRef =
    useRef(0);

  const lastDetectionRef =
    useRef(0);

  const lastVideoTimeRef =
    useRef(-1);

  const pathLengthRef =
    useRef(0);

  const targetDistancesRef =
    useRef([]);

  const holdPositionsRef =
    useRef([]);

  const lateralSamplesRef =
    useRef([]);

  const errorCountRef =
    useRef(0);

  const nearTargetRef =
    useRef(false);

  const finishingRef =
    useRef(false);

  const phaseRef =
    useRef("waiting");

  useEffect(() => {
    return () => {
      stopEverything();
    };
  }, []);

  const setCurrentPhase =
    (value) => {
      phaseRef.current =
        value;

      setPhase(value);
    };

  const stopEverything = () => {
    if (frameRef.current) {
      cancelAnimationFrame(
        frameRef.current
      );

      frameRef.current = null;
    }

    if (timerRef.current) {
      clearInterval(
        timerRef.current
      );

      timerRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current
        .getTracks()
        .forEach((track) =>
          track.stop()
        );

      streamRef.current =
        null;
    }

    if (landmarkerRef.current) {
      try {
        landmarkerRef.current.close();
      } catch {
        // Ignore cleanup errors.
      }

      landmarkerRef.current =
        null;
    }

    if (videoRef.current) {
      videoRef.current.srcObject =
        null;
    }
  };

  const getPalmCenter =
    (landmarks) => {
      /*
       * Palm center uses wrist +
       * four MCP landmarks.
       *
       * This is more stable for a
       * hand-control game than using
       * a single fingertip.
       */
      const indices = [
        0,
        5,
        9,
        13,
        17,
      ];

      const valid =
        indices
          .map(
            (index) =>
              landmarks[index]
          )
          .filter(Boolean);

      if (!valid.length) {
        return null;
      }

      return {
        x:
          mean(
            valid.map(
              (point) =>
                point.x
            )
          ),

        y:
          mean(
            valid.map(
              (point) =>
                point.y
            )
          ),
      };
    };

  const smoothPoint =
    (point) => {
      if (
        !smoothedPointRef.current
      ) {
        smoothedPointRef.current = {
          ...point,
        };

        return smoothedPointRef.current;
      }

      const previous =
        smoothedPointRef.current;

      const next = {
        x:
          previous.x +
          (point.x -
            previous.x) *
            SMOOTHING_ALPHA,

        y:
          previous.y +
          (point.y -
            previous.y) *
            SMOOTHING_ALPHA,
      };

      smoothedPointRef.current =
        next;

      return next;
    };

  const drawHand =
    (landmarks, canvas, ctx) => {
      ctx.clearRect(
        0,
        0,
        canvas.width,
        canvas.height
      );

      if (!landmarks) {
        return;
      }

      const points =
        landmarks.map(
          (landmark) => ({
            x:
              landmark.x *
              canvas.width,

            y:
              landmark.y *
              canvas.height,
          })
        );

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

      const active =
        phaseRef.current ===
          "holding" ||
        phaseRef.current ===
          "success";

      ctx.strokeStyle =
        active
          ? "#73ff9d"
          : "rgba(255,255,255,0.86)";

      ctx.lineWidth =
        active ? 4 : 3;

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
        active
          ? "#73ff9d"
          : "#ffffff";

      points.forEach(
        (point) => {
          ctx.beginPath();

          ctx.arc(
            point.x,
            point.y,
            active ? 5 : 4,
            0,
            Math.PI * 2
          );

          ctx.fill();
        }
      );
    };

  const getRightHand =
    (result) => {
      if (
        !result?.landmarks ||
        !result?.handednesses
      ) {
        return null;
      }

      let rightCandidate =
        null;

      let rightScore = 0;

      result.landmarks.forEach(
        (hand, index) => {
          const category =
            result.handednesses?.[
              index
            ]?.[0];

          const name =
            category?.categoryName;

          const confidence =
            category?.score || 0;

          if (
            name?.toLowerCase() ===
              "right" &&
            confidence >
              rightScore
          ) {
            rightCandidate = hand;
            rightScore =
              confidence;
          }
        }
      );

      return rightCandidate;
    };

  const finishTask = () => {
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

    const metrics =
      calculateTaskMetrics({
        targetDistances:
          targetDistancesRef.current,

        holdPositions:
          holdPositionsRef.current,

        start:
          startPointRef.current,

        end:
          lastPointRef.current,

        pathLength:
          pathLengthRef.current,

        targetX:
          targetRef.current?.x ||
          0,

        lateralSamples:
          lateralSamplesRef.current,

        duration,

        errors:
          errorCountRef.current,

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
        challenge.id,

      taskName:
        challenge.name,

      hand: "right",

      duration:
        Number(
          duration.toFixed(1)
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
          metrics.errors + 1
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

    stopEverything();

    setTimeout(
      () => {
        onComplete({
          sessionId:
            Date.now(),

          date:
            new Date().toISOString(),

          duration,

          overallScore:
            metrics.score,

          averageAccuracy:
            metrics.accuracy,

          averageTime:
            duration,

          totalErrors:
            metrics.errors,

          tasks: [result],
        });
      },
      450
    );
  };

  const finalizeCalibration =
    () => {
      const samples =
        calibrationSamplesRef.current;

      if (!samples.length) {
        return;
      }

      const averagePoint = {
        x:
          mean(
            samples.map(
              (point) =>
                point.x
            )
          ),

        y:
          mean(
            samples.map(
              (point) =>
                point.y
            )
          ),
      };

      startPointRef.current =
        averagePoint;

      lastPointRef.current =
        averagePoint;

      const target = {
        x: clamp(
          averagePoint.x,
          0.15,
          0.85
        ),

        y: clamp(
          averagePoint.y -
            TARGET_DISTANCE,
          0.10,
          0.68
        ),
      };

      targetRef.current =
        target;

      setTargetPosition(
        target
      );

      movementStartRef.current =
        performance.now();

      lastPointRef.current =
        averagePoint;

      pathLengthRef.current = 0;

      targetDistancesRef.current =
        [];

      holdPositionsRef.current =
        [];

      lateralSamplesRef.current =
        [];

      errorCountRef.current = 0;

      nearTargetRef.current =
        false;

      holdStartRef.current = 0;

      setErrors(0);

      setElapsed(0);

      setCurrentPhase(
        "moving"
      );

      setStatus(
        "Move your RIGHT hand into the target."
      );

      calibrationSamplesRef.current =
        [];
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
        frameRef.current =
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
        frameRef.current =
          requestAnimationFrame(
            processFrame
          );

        return;
      }

      if (
        video.currentTime ===
        lastVideoTimeRef.current
      ) {
        frameRef.current =
          requestAnimationFrame(
            processFrame
          );

        return;
      }

      lastDetectionRef.current =
        timestamp;

      lastVideoTimeRef.current =
        video.currentTime;

      try {
        const result =
          landmarker.detectForVideo(
            video,
            timestamp
          );

        const rightHand =
          getRightHand(result);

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

        if (!rightHand) {
          ctx.clearRect(
            0,
            0,
            canvas.width,
            canvas.height
          );

          setHandDetected(
            false
          );

          if (
            phaseRef.current ===
            "calibrating"
          ) {
            setStatus(
              "Show your RIGHT hand to the camera."
            );
          } else if (
            phaseRef.current ===
            "moving"
          ) {
            setStatus(
              "Right hand lost — show it clearly."
            );

            holdStartRef.current =
              0;

            setHoldProgress(0);
          }

          frameRef.current =
            requestAnimationFrame(
              processFrame
            );

          return;
        }

        setHandDetected(
          true
        );

        drawHand(
          rightHand,
          canvas,
          ctx
        );

        const palm =
          getPalmCenter(
            rightHand
          );

        if (!palm) {
          frameRef.current =
            requestAnimationFrame(
              processFrame
            );

          return;
        }

        const point =
          smoothPoint(
            palm
          );

        if (
          phaseRef.current ===
          "waiting"
        ) {
          calibrationStartRef.current =
            timestamp;

          calibrationSamplesRef.current =
            [];

          setCurrentPhase(
            "calibrating"
          );

          setStatus(
            "Keep your right hand still for calibration..."
          );
        }

        if (
          phaseRef.current ===
          "calibrating"
        ) {
          const samples =
            calibrationSamplesRef.current;

          samples.push({
            ...point,
          });

          /*
           * If the starting hand position
           * moves too much, restart
           * calibration.
           */
          if (
            samples.length >= 10
          ) {
            const xs =
              samples.map(
                (item) =>
                  item.x
              );

            const ys =
              samples.map(
                (item) =>
                  item.y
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

            if (range > 0.09) {
              calibrationSamplesRef.current =
                [];

              calibrationStartRef.current =
                timestamp;

              setStatus(
                "Keep your hand still — recalibrating..."
              );
            }
          }

          const calibrationTime =
            timestamp -
            calibrationStartRef.current;

          if (
            calibrationTime >=
              CALIBRATION_MS &&
            calibrationSamplesRef.current
              .length >= 15
          ) {
            finalizeCalibration();
          }

          frameRef.current =
            requestAnimationFrame(
              processFrame
            );

          return;
        }

        const target =
          targetRef.current;

        if (
          !target ||
          !startPointRef.current
        ) {
          frameRef.current =
            requestAnimationFrame(
              processFrame
            );

          return;
        }

        /*
         * Track the complete movement
         * trajectory.
         */
        if (
          lastPointRef.current
        ) {
          pathLengthRef.current +=
            distance(
              lastPointRef.current,
              point
            );
        }

        lastPointRef.current =
          point;

        const targetDistance =
          distance(
            point,
            target
          );

        const currentAccuracy =
          clamp(
            Math.round(
              (1 -
                targetDistance /
                  (TARGET_RADIUS *
                    1.5)) *
                100
            ),
            0,
            100
          );

        setAccuracy(
          currentAccuracy
        );

        const lateralError =
          Math.abs(
            point.x -
              target.x
          );

        lateralSamplesRef.current.push(
          lateralError
        );

        const inTarget =
          targetDistance <=
          TARGET_RADIUS;

        const nearTarget =
          targetDistance <=
          TARGET_RADIUS * 1.8;

        const movedUp =
          point.y <
          startPointRef.current.y -
            0.08;

        /*
         * Only begin measuring the
         * target attempt once the
         * required upward movement
         * has happened.
         */
        if (
          movedUp &&
          nearTarget
        ) {
          nearTargetRef.current =
            true;
        }

        /*
         * If the hand enters the target
         * area and then leaves before
         * completing the hold, that's
         * one genuine failed attempt.
         */
        if (
          nearTargetRef.current &&
          !inTarget &&
          holdStartRef.current
        ) {
          errorCountRef.current +=
            1;

          setErrors(
            errorCountRef.current
          );

          holdStartRef.current =
            0;

          setHoldProgress(0);

          nearTargetRef.current =
            false;
        }

        if (
          inTarget &&
          movedUp
        ) {
          targetDistancesRef.current.push(
            targetDistance
          );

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

          const heldFor =
            timestamp -
            holdStartRef.current;

          const progress =
            clamp(
              (heldFor /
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
            heldFor >=
            HOLD_MS
          ) {
            finishTask();
          }
        } else {
          if (
            phaseRef.current ===
            "holding"
          ) {
            setCurrentPhase(
              "moving"
            );
          }

          holdStartRef.current =
            0;

          setHoldProgress(0);

          if (
            currentAccuracy >=
            75
          ) {
            setStatus(
              "Almost there — center your hand in the target."
            );
          } else {
            setStatus(
              "Move your RIGHT hand upward into the target."
            );
          }
        }

        if (
          phaseRef.current ===
          "moving" ||
          phaseRef.current ===
          "holding"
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

        setStatus(
          "Hand tracking stopped because an error occurred."
        );

        return;
      }

      frameRef.current =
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
                  ideal: 640,
                },

                height: {
                  ideal: 480,
                },
              },

              audio: false,
            }
          );

        streamRef.current =
          stream;

        setStatus(
          "Camera connected. Loading hand tracker..."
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
                0.60,

              minHandPresenceConfidence:
                0.60,

              minTrackingConfidence:
                0.60,
            }
          );

        landmarkerRef.current =
          landmarker;

        const video =
          videoRef.current;

        video.srcObject =
          stream;

        await new Promise(
          (resolve, reject) => {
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

        calibrationSamplesRef.current =
          [];

        startPointRef.current =
          null;

        lastPointRef.current =
          null;

        smoothedPointRef.current =
          null;

        targetRef.current =
          null;

        holdStartRef.current =
          0;

        movementStartRef.current =
          0;

        pathLengthRef.current =
          0;

        errorCountRef.current =
          0;

        targetDistancesRef.current =
          [];

        holdPositionsRef.current =
          [];

        lateralSamplesRef.current =
          [];

        nearTargetRef.current =
          false;

        finishingRef.current =
          false;

        lastDetectionRef.current =
          0;

        lastVideoTimeRef.current =
          -1;

        setTargetPosition(
          null
        );

        setHandDetected(
          false
        );

        setAccuracy(0);
        setPrecision(0);
        setStability(0);
        setControl(0);
        setSpeed(0);
        setScore(0);
        setElapsed(0);
        setErrors(0);
        setHoldProgress(0);

        setCurrentPhase(
          "waiting"
        );

        setCameraState(
          "ready"
        );

        setStatus(
          "Show ONLY your RIGHT hand to begin."
        );

        frameRef.current =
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
            "MoveSync could not start the hand tracker."
          );
        }
      }
    };

  const phaseLabel =
    phase === "calibrating"
      ? "CALIBRATING"
      : phase === "holding"
      ? "HOLDING"
      : phase === "success"
      ? "COMPLETE"
      : "READY";

  return (
    <main className="training-page">
      <div className="training-card">
        <div className="training-header">
          <div>
            <p className="eyebrow">
              Challenge 01
            </p>

            <h1>
              Right Hand Raise
            </h1>
          </div>

          <button
            className="back-button"
            onClick={() => {
              stopEverything();
              onExit();
            }}
          >
            Exit
          </button>
        </div>

        <div className="challenge-layout">
          <section className="camera-panel">
            <video
              ref={videoRef}
              className="camera-video"
              muted
              playsInline
            />

            <canvas
              ref={canvasRef}
              className="pose-canvas"
            />

            {targetPosition && (
              <div
                className={`movement-target ${
                  phase ===
                    "holding" ||
                  phase ===
                    "success"
                    ? "active"
                    : ""
                }`}
                style={{
                  left:
                    `${
                      (1 -
                        targetPosition.x) *
                      100
                    }%`,

                  top:
                    `${
                      targetPosition.y *
                      100
                    }%`,
                }}
              >
                <span />
              </div>
            )}

            <div className="camera-badge">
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
                ? "LIVE TRACKING"
                : "CAMERA"}
            </div>

            {cameraState ===
              "ready" && (
              <div
                style={{
                  position:
                    "absolute",

                  bottom: 18,
                  left: 18,

                  zIndex: 5,

                  padding:
                    "8px 12px",

                  borderRadius:
                    "999px",

                  background:
                    "rgba(0,0,0,0.45)",

                  color:
                    "white",

                  fontSize: "10px",

                  fontWeight: 800,

                  letterSpacing:
                    "0.1em",
                }}
              >
                {handDetected
                  ? `RIGHT HAND · ${phaseLabel}`
                  : "SHOW RIGHT HAND"}
              </div>
            )}

            {cameraState ===
              "idle" && (
              <div className="camera-overlay">
                <div className="camera-icon">
                  ◉
                </div>

                <h2>
                  Camera check
                </h2>

                <p>
                  Show only your
                  right hand. MoveSync
                  will first calibrate
                  your starting position.
                </p>

                <button
                  className="start-button"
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
              <div className="camera-overlay">
                <div className="loader"></div>

                <h2>
                  Preparing MoveSync
                </h2>

                <p>
                  {status}
                </p>
              </div>
            )}

            {cameraState ===
              "error" && (
              <div className="camera-overlay">
                <div className="camera-icon">
                  !
                </div>

                <h2>
                  Tracker unavailable
                </h2>

                <p>
                  {status}
                </p>

                {debugError && (
                  <code
                    style={{
                      display:
                        "block",
                      maxWidth:
                        "600px",
                      margin:
                        "10px 0 20px",
                      padding:
                        "10px 14px",
                      borderRadius:
                        "10px",
                      background:
                        "rgba(255,255,255,0.08)",
                      color:
                        "rgba(255,255,255,0.7)",
                      fontSize:
                        "11px",
                      lineHeight:
                        "1.5",
                      wordBreak:
                        "break-word",
                    }}
                  >
                    {debugError}
                  </code>
                )}

                <button
                  className="start-button"
                  onClick={
                    startCamera
                  }
                >
                  Try Again
                </button>
              </div>
            )}
          </section>

          <aside className="challenge-panel">
            <div>
              <div className="challenge-meta">
                <span>
                  Hand Coordination
                </span>

                <span>
                  01 / 05
                </span>
              </div>

              <div className="progress-bar">
                <div />
              </div>

              <h2>
                Raise your RIGHT hand
                into the target.
              </h2>

              <p className="challenge-copy">
                Keep your hand visible.
                Move the palm smoothly
                toward the target and
                hold it steady.
              </p>
            </div>

            <div>
              <div
                className={`result-box ${
                  phase ===
                  "holding"
                    ? "active"
                    : ""
                } ${
                  phase ===
                  "success"
                    ? "success"
                    : ""
                }`}
              >
                <span className="result-label">
                  STATUS
                </span>

                <strong>
                  {phase ===
                  "success"
                    ? "Complete"
                    : phase ===
                      "holding"
                    ? "Hold position"
                    : phase ===
                      "calibrating"
                    ? "Calibrating"
                    : "Ready"}
                </strong>

                <p>
                  {status}
                </p>

                {phase ===
                    "holding" && (
                  <div className="hold-progress">
                    <div
                      style={{
                        width:
                          `${holdProgress}%`,
                      }}
                    />
                  </div>
                )}
              </div>

              <div className="metric-grid">
                <div>
                  <span>
                    Accuracy
                  </span>

                  <strong>
                    {accuracy}%
                  </strong>
                </div>

                <div>
                  <span>
                    Score
                  </span>

                  <strong>
                    {score}
                  </strong>
                </div>

                <div>
                  <span>
                    Precision
                  </span>

                  <strong>
                    {precision}%
                  </strong>
                </div>

                <div>
                  <span>
                    Stability
                  </span>

                  <strong>
                    {stability}%
                  </strong>
                </div>

                <div>
                  <span>
                    Control
                  </span>

                  <strong>
                    {control}%
                  </strong>
                </div>

                <div>
                  <span>
                    Speed
                  </span>

                  <strong>
                    {speed}%
                  </strong>
                </div>

                <div>
                  <span>
                    Time
                  </span>

                  <strong>
                    {formatDuration(
                      elapsed
                    )}
                  </strong>
                </div>

                <div>
                  <span>
                    Errors
                  </span>

                  <strong>
                    {errors}
                  </strong>
                </div>
              </div>

              {cameraState ===
                "ready" && (
                <button
                  className="stop-button"
                  onClick={() => {
                    stopEverything();

                    setCameraState(
                      "idle"
                    );

                    setCurrentPhase(
                      "waiting"
                    );

                    setStatus(
                      "Enable the camera to begin."
                    );
                  }}
                >
                  Stop Camera
                </button>
              )}
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}

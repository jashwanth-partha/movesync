import { useEffect, useRef, useState } from "react";
import {
  FilesetResolver,
  HandLandmarker,
} from "@mediapipe/tasks-vision";

import { ACTIVE_CHALLENGES } from "../../data/challenges";
import {
  accuracyFromDistance,
  calculateTaskScore,
  clamp,
  distance,
  formatDuration,
} from "../../utils/metrics";

const WASM_URL =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.0.1/wasm";

const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

const HOLD_MS = 750;
const TARGET_RADIUS = 0.14;
const FRAME_INTERVAL = 50;

export default function TrainingSession({
  onComplete,
  onExit,
}) {
  const challenge = ACTIVE_CHALLENGES[0];

  const [cameraState, setCameraState] = useState("idle");
  const [status, setStatus] = useState(
    "Enable the camera to begin."
  );
  const [movementState, setMovementState] = useState(
    "waiting"
  );
  const [accuracy, setAccuracy] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [errors, setErrors] = useState(0);
  const [holdProgress, setHoldProgress] = useState(0);
  const [targetPosition, setTargetPosition] = useState(null);
  const [handDetected, setHandDetected] = useState(false);
  const [debugError, setDebugError] = useState("");

  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  const streamRef = useRef(null);
  const handLandmarkerRef = useRef(null);
  const animationRef = useRef(null);
  const timerRef = useRef(null);

  const targetRef = useRef(null);
  const startPointRef = useRef(null);
  const selectedHandRef = useRef(null);

  const holdStartRef = useRef(0);
  const sessionStartRef = useRef(0);
  const lastDetectionRef = useRef(0);
  const lastVideoTimeRef = useRef(-1);

  const accuracySamplesRef = useRef([]);
  const errorCountRef = useRef(0);
  const targetAttemptedRef = useRef(false);

  const finishingRef = useRef(false);

  const stopEverything = () => {
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }

    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current
        .getTracks()
        .forEach((track) => track.stop());

      streamRef.current = null;
    }

    if (handLandmarkerRef.current) {
      try {
        handLandmarkerRef.current.close();
      } catch {
        // Ignore cleanup errors.
      }

      handLandmarkerRef.current = null;
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  useEffect(() => {
    return () => {
      stopEverything();
    };
  }, []);

  const drawHands = (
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

    if (!hands?.length) {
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

    hands.forEach((hand, handIndex) => {
      const isSelected =
        selectedHandRef.current ===
        handIndex;

      const points = hand.map(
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
        isSelected
          ? "#73ff9d"
          : "rgba(255,255,255,0.7)";

      ctx.lineWidth =
        isSelected ? 4 : 2;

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
        isSelected
          ? "#73ff9d"
          : "#ffffff";

      points.forEach(
        (point) => {
          ctx.beginPath();

          ctx.arc(
            point.x,
            point.y,
            isSelected ? 5 : 3,
            0,
            Math.PI * 2
          );

          ctx.fill();
        }
      );
    });
  };

  const finishTask = () => {
    if (finishingRef.current) {
      return;
    }

    finishingRef.current = true;

    const duration = Math.max(
      0.1,
      (performance.now() -
        sessionStartRef.current) /
        1000
    );

    const samples =
      accuracySamplesRef.current;

    const finalAccuracy =
      samples.length > 0
        ? Math.round(
            samples.reduce(
              (sum, value) =>
                sum + value,
              0
            ) /
              samples.length
          )
        : accuracy;

    const finalErrors =
      errorCountRef.current;

    const score =
      calculateTaskScore({
        accuracy:
          finalAccuracy,
        duration,
        errors:
          finalErrors,
      });

    const taskResult = {
      taskId: challenge.id,
      taskName: challenge.name,
      hand: "right",
      duration:
        Number(
          duration.toFixed(1)
        ),
      accuracy:
        finalAccuracy,
      errors:
        finalErrors,
      attempts:
        Math.max(
          1,
          finalErrors + 1
        ),
      score,
      completed: true,
      timestamp:
        new Date().toISOString(),
    };

    stopEverything();

    onComplete({
      sessionId: Date.now(),
      date:
        new Date().toISOString(),
      duration,
      overallScore: score,
      averageAccuracy:
        finalAccuracy,
      averageTime: duration,
      totalErrors:
        finalErrors,
      tasks: [taskResult],
    });
  };

  const processFrame = (
    timestamp
  ) => {
    const video =
      videoRef.current;

    const canvas =
      canvasRef.current;

    const landmarker =
      handLandmarkerRef.current;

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

    try {
      const result =
        landmarker.detectForVideo(
          video,
          timestamp
        );

      const hands =
        result.landmarks || [];

      const ctx =
        canvas.getContext("2d");

      canvas.width =
        video.videoWidth || 640;

      canvas.height =
        video.videoHeight || 480;

      drawHands(
        hands,
        canvas,
        ctx
      );

      if (!hands.length) {
        setHandDetected(false);
        setMovementState(
          "waiting"
        );
        setAccuracy(0);
        setHoldProgress(0);

        holdStartRef.current = 0;

        setStatus(
          "Show your RIGHT hand clearly to the camera."
        );

        animationRef.current =
          requestAnimationFrame(
            processFrame
          );

        return;
      }

      setHandDetected(true);

      /*
       * We intentionally use the first
       * clearly detected hand for this
       * calibration task.
       *
       * The user is instructed to show
       * only the right hand.
       *
       * This avoids relying on webcam
       * mirror handedness while we build
       * the movement engine.
       */
      if (
        selectedHandRef.current ===
        null
      ) {
        selectedHandRef.current = 0;
      }

      const hand =
        hands[
          selectedHandRef.current
        ];

      if (!hand) {
        selectedHandRef.current = 0;

        animationRef.current =
          requestAnimationFrame(
            processFrame
          );

        return;
      }

      const wrist = hand[0];

      if (!wrist) {
        animationRef.current =
          requestAnimationFrame(
            processFrame
          );

        return;
      }

      /*
       * Calibration:
       *
       * The first stable wrist position
       * becomes the starting position.
       *
       * The target is placed above it.
       */
      if (
        !startPointRef.current
      ) {
        startPointRef.current = {
          x: wrist.x,
          y: wrist.y,
        };

        const target = {
          x: clamp(
            wrist.x,
            0.18,
            0.82
          ),

          y: clamp(
            wrist.y - 0.28,
            0.12,
            0.72
          ),
        };

        targetRef.current =
          target;

        setTargetPosition(
          target
        );

        setStatus(
          "Move your RIGHT hand upward into the target."
        );

        animationRef.current =
          requestAnimationFrame(
            processFrame
          );

        return;
      }

      const target =
        targetRef.current;

      if (!target) {
        animationRef.current =
          requestAnimationFrame(
            processFrame
          );

        return;
      }

      const currentDistance =
        distance(
          wrist,
          target
        );

      const currentAccuracy =
        accuracyFromDistance(
          currentDistance,
          0.30
        );

      setAccuracy(
        currentAccuracy
      );

      const movedUp =
        wrist.y <
        startPointRef.current.y -
          0.08;

      const inTarget =
        currentDistance <=
          TARGET_RADIUS &&
        movedUp;

      /*
       * An attempt is counted when the
       * player has moved meaningfully
       * upward but hasn't reached the
       * target.
       */
      const meaningfulMovement =
        wrist.y <
        startPointRef.current.y -
          0.10;

      if (
        meaningfulMovement &&
        !inTarget
      ) {
        targetAttemptedRef.current =
          true;
      }

      /*
       * Count an error when the user
       * gets close to the target,
       * enters it, but drops out before
       * completing the hold.
       */
      if (
        targetAttemptedRef.current &&
        !inTarget &&
        holdStartRef.current &&
        timestamp -
          lastDetectionRef.current >
          0
      ) {
        errorCountRef.current =
          errorCountRef.current + 1;

        setErrors(
          errorCountRef.current
        );

        holdStartRef.current = 0;
        targetAttemptedRef.current =
          false;
      }

      if (inTarget) {
        accuracySamplesRef.current.push(
          currentAccuracy
        );

        if (
          !holdStartRef.current
        ) {
          holdStartRef.current =
            timestamp;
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

        setMovementState(
          "holding"
        );

        setStatus(
          progress >= 100
            ? "Great!"
            : "Hold your hand steady..."
        );

        if (
          heldFor >=
          HOLD_MS
        ) {
          setMovementState(
            "success"
          );

          setStatus(
            "Challenge complete ✓"
          );

          window.setTimeout(
            finishTask,
            300
          );
        }
      } else {
        holdStartRef.current = 0;
        setHoldProgress(0);
        setMovementState(
          "waiting"
        );

        if (
          currentAccuracy >=
          70
        ) {
          setStatus(
            "Almost there — move closer to the target."
          );
        } else {
          setStatus(
            "Move your RIGHT hand upward into the target."
          );
        }
      }
    } catch (error) {
      console.error(
        "Hand tracking error:",
        error
      );

      setDebugError(
        error?.message ||
          String(error)
      );

      setCameraState(
        "error"
      );

      stopEverything();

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

        if (
          !navigator.mediaDevices ||
          !navigator.mediaDevices
            .getUserMedia
        ) {
          throw new Error(
            "Camera API is unavailable."
          );
        }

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
                0.55,

              minHandPresenceConfidence:
                0.55,

              minTrackingConfidence:
                0.55,
            }
          );

        handLandmarkerRef.current =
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

        selectedHandRef.current =
          null;

        startPointRef.current =
          null;

        targetRef.current =
          null;

        setTargetPosition(
          null
        );

        holdStartRef.current =
          0;

        errorCountRef.current =
          0;

        targetAttemptedRef.current =
          false;

        accuracySamplesRef.current =
          [];

        finishingRef.current =
          false;

        lastVideoTimeRef.current =
          -1;

        lastDetectionRef.current =
          0;

        sessionStartRef.current =
          performance.now();

        setAccuracy(0);
        setErrors(0);
        setElapsed(0);
        setHoldProgress(0);
        setHandDetected(false);
        setMovementState(
          "waiting"
        );
        setCameraState(
          "ready"
        );

        setStatus(
          "Show ONLY your RIGHT hand to begin."
        );

        timerRef.current =
          window.setInterval(
            () => {
              if (
                sessionStartRef.current &&
                !finishingRef.current
              ) {
                setElapsed(
                  (performance.now() -
                    sessionStartRef.current) /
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
            "Camera permission was blocked. Allow camera access and try again."
          );
        } else {
          setStatus(
            "MoveSync could not start the hand tracker."
          );
        }
      }
    };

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
                  movementState ===
                    "holding" ||
                  movementState ===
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
                className="hand-status"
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
                  fontSize:
                    "10px",
                  fontWeight:
                    800,
                  letterSpacing:
                    "0.1em",
                }}
              >
                {handDetected
                  ? "HAND DETECTED"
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
                  right hand clearly
                  to the camera.
                  MoveSync will
                  calibrate your
                  starting position.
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
                Show only your
                right hand. The
                first position is
                calibrated
                automatically.
                Then move your hand
                upward into the
                target and hold it
                steady.
              </p>
            </div>

            <div>
              <div
                className={`result-box ${
                  movementState ===
                  "holding"
                    ? "active"
                    : ""
                } ${
                  movementState ===
                  "success"
                    ? "success"
                    : ""
                }`}
              >
                <span className="result-label">
                  STATUS
                </span>

                <strong>
                  {movementState ===
                  "success"
                    ? "Complete"
                    : movementState ===
                      "holding"
                    ? "Hold position"
                    : "Ready"}
                </strong>

                <p>
                  {status}
                </p>

                {movementState ===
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

                <div>
                  <span>
                    Tracker
                  </span>

                  <strong>
                    {cameraState ===
                    "ready"
                      ? "ON"
                      : "OFF"}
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

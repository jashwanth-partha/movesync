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

const HOLD_MS = 900;
const TARGET_RADIUS = 0.13;
const DETECTION_INTERVAL = 55;

export default function TrainingSession({
  onComplete,
  onExit,
}) {
  const challenge = ACTIVE_CHALLENGES[0];

  const [cameraState, setCameraState] =
    useState("idle");

  const [status, setStatus] = useState(
    "Enable the camera to begin."
  );

  const [movementState, setMovementState] =
    useState("waiting");

  const [accuracy, setAccuracy] =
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
  const handRef = useRef(null);
  const animationRef = useRef(null);

  const lastVideoTimeRef = useRef(-1);
  const lastDetectionRef = useRef(0);

  const startTimeRef = useRef(0);
  const holdStartRef = useRef(0);

  const startPointRef = useRef(null);

  const errorCountRef = useRef(0);
  const lastErrorRef = useRef(0);

  const accuracySamplesRef =
    useRef([]);

  const finishingRef =
    useRef(false);

  const movementStateRef =
    useRef("waiting");

  useEffect(() => {
    return () => {
      stopEverything();
    };
  }, []);

  const setMovement = (value) => {
    movementStateRef.current = value;
    setMovementState(value);
  };

  const stopEverything = () => {
    if (animationRef.current) {
      cancelAnimationFrame(
        animationRef.current
      );

      animationRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current
        .getTracks()
        .forEach((track) =>
          track.stop()
        );

      streamRef.current = null;
    }

    if (handRef.current) {
      try {
        handRef.current.close();
      } catch {
        // Ignore cleanup errors.
      }

      handRef.current = null;
    }

    if (videoRef.current) {
      videoRef.current.srcObject =
        null;
    }
  };

  const drawHand = (
    hand,
    canvas,
    ctx
  ) => {
    if (!hand) return;

    const points =
      hand.map((landmark) => ({
        x:
          landmark.x *
          canvas.width,

        y:
          landmark.y *
          canvas.height,
      }));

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

    ctx.strokeStyle =
      movementStateRef.current ===
      "holding" ||
      movementStateRef.current ===
      "success"
        ? "rgba(115,255,157,0.98)"
        : "rgba(255,255,255,0.88)";

    ctx.lineWidth = 3;

    connections.forEach(
      ([a, b]) => {
        if (!points[a] || !points[b])
          return;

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
      movementStateRef.current ===
      "holding" ||
      movementStateRef.current ===
      "success"
        ? "#73ff9d"
        : "#ffffff";

    points.forEach((point) => {
      ctx.beginPath();

      ctx.arc(
        point.x,
        point.y,
        4,
        0,
        Math.PI * 2
      );

      ctx.fill();
    });
  };

  const findRightHand =
    (result) => {
      if (
        !result?.landmarks ||
        !result?.handednesses
      ) {
        return null;
      }

      for (
        let i = 0;
        i <
        result.landmarks.length;
        i++
      ) {
        const handedness =
          result.handednesses?.[i]?.[0];

        const name =
          handedness?.categoryName;

        if (
          name?.toLowerCase() ===
          "right"
        ) {
          return result.landmarks[i];
        }
      }

      return null;
    };

  const createTarget =
    (startPoint) => {
      const target = {
        x: clamp(
          startPoint.x,
          0.18,
          0.82
        ),

        y: clamp(
          startPoint.y - 0.25,
          0.12,
          0.72
        ),
      };

      startPointRef.current =
        startPoint;

      setTargetPosition(target);
    };

  const finishTask = () => {
    if (finishingRef.current) {
      return;
    }

    finishingRef.current = true;

    const duration =
      Math.max(
        0.1,
        (performance.now() -
          startTimeRef.current) /
          1000
      );

    const samples =
      accuracySamplesRef.current;

    const finalAccuracy =
      samples.length
        ? Math.round(
            samples.reduce(
              (sum, value) =>
                sum + value,
              0
            ) / samples.length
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

    const result = {
      taskId: challenge.id,

      taskName:
        challenge.name,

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
        finalErrors + 1,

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

      overallScore:
        score,

      averageAccuracy:
        finalAccuracy,

      averageTime:
        duration,

      totalErrors:
        finalErrors,

      tasks: [result],
    });
  };

  const processFrame =
    (timestamp) => {
      const video =
        videoRef.current;

      const canvas =
        canvasRef.current;

      const hand =
        handRef.current;

      if (
        !video ||
        !canvas ||
        !hand ||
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
        DETECTION_INTERVAL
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
          hand.detectForVideo(
            video,
            timestamp
          );

        const ctx =
          canvas.getContext("2d");

        canvas.width =
          video.videoWidth;

        canvas.height =
          video.videoHeight;

        ctx.clearRect(
          0,
          0,
          canvas.width,
          canvas.height
        );

        const rightHand =
          findRightHand(result);

        if (!rightHand) {
          setMovement(
            "waiting"
          );

          setStatus(
            "Show your RIGHT hand clearly to the camera."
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

        drawHand(
          rightHand,
          canvas,
          ctx
        );

        const fingertip =
          rightHand[8];

        if (!fingertip) {
          animationRef.current =
            requestAnimationFrame(
              processFrame
            );

          return;
        }

        /*
         * First visible right-hand
         * position becomes the starting
         * point. The target is generated
         * above it.
         */
        if (
          !startPointRef.current
        ) {
          createTarget({
            x: fingertip.x,
            y: fingertip.y,
          });

          setStatus(
            "Now raise your RIGHT hand into the target."
          );

          animationRef.current =
            requestAnimationFrame(
              processFrame
            );

          return;
        }

        const target =
          targetPosition;

        if (!target) {
          animationRef.current =
            requestAnimationFrame(
              processFrame
            );

          return;
        }

        const currentDistance =
          distance(
            fingertip,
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

        const startPoint =
          startPointRef.current;

        const movedUp =
          fingertip.y <
          startPoint.y - 0.12;

        const inTarget =
          currentDistance <=
            TARGET_RADIUS &&
          movedUp;

        /*
         * Error:
         * the right hand begins moving
         * significantly but is still far
         * from the target.
         */
        const significantMovement =
          distance(
            fingertip,
            startPoint
          ) > 0.18;

        if (
          significantMovement &&
          !inTarget &&
          timestamp -
            lastErrorRef.current >
            1800
        ) {
          lastErrorRef.current =
            timestamp;

          errorCountRef.current +=
            1;

          setErrors(
            errorCountRef.current
          );
        }

        if (inTarget) {
          accuracySamplesRef.current.push(
            currentAccuracy
          );

          if (!holdStartRef.current) {
            holdStartRef.current =
              timestamp;
          }

          const held =
            timestamp -
            holdStartRef.current;

          const progress =
            clamp(
              (held / HOLD_MS) *
                100,
              0,
              100
            );

          setHoldProgress(
            progress
          );

          setMovement(
            "holding"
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
            setMovement(
              "success"
            );

            setStatus(
              "Challenge complete ✓"
            );

            window.setTimeout(
              finishTask,
              350
            );
          }
        } else {
          holdStartRef.current =
            0;

          setHoldProgress(
            0
          );

          setMovement(
            "waiting"
          );

          if (
            currentAccuracy >=
            65
          ) {
            setStatus(
              "Almost there — move into the target."
            );
          } else {
            setStatus(
              "Raise your RIGHT hand into the target."
            );
          }
        }
      } catch (error) {
        console.error(
          "Hand detection error:",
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

        setDebugError(
          ""
        );

        setStatus(
          "Requesting camera access..."
        );

        if (
          !navigator.mediaDevices ||
          !navigator.mediaDevices
            .getUserMedia
        ) {
          throw new Error(
            "Camera API is unavailable in this browser context."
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

        const handLandmarker =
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

        handRef.current =
          handLandmarker;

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
                      "Camera video did not start within 8 seconds."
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

        startPointRef.current =
          null;

        setTargetPosition(
          null
        );

        startTimeRef.current =
          performance.now();

        holdStartRef.current =
          0;

        errorCountRef.current =
          0;

        lastErrorRef.current =
          0;

        accuracySamplesRef.current =
          [];

        lastVideoTimeRef.current =
          -1;

        lastDetectionRef.current =
          0;

        finishingRef.current =
          false;

        setElapsed(0);
        setErrors(0);
        setAccuracy(0);
        setHoldProgress(0);
        setMovement(
          "waiting"
        );
        setCameraState(
          "ready"
        );

        setStatus(
          "Show your RIGHT hand to begin."
        );

        const timer =
          window.setInterval(
            () => {
              if (
                startTimeRef.current &&
                !finishingRef.current
              ) {
                setElapsed(
                  (performance.now() -
                    startTimeRef.current) /
                    1000
                );
              }
            },
            100
          );

        video.dataset.timer =
          String(timer);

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

        setStatus(
          error?.name ===
            "NotAllowedError"
            ? "Camera permission was blocked."
            : "MoveSync could not start the hand tracker."
        );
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
              "idle" && (
              <div className="camera-overlay">
                <div className="camera-icon">
                  ◉
                </div>

                <h2>
                  Camera check
                </h2>

                <p>
                  MoveSync will detect
                  your hand position
                  directly in the
                  browser.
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
                First, show your right
                hand. Move the tip of
                your index finger upward
                into the target and hold
                it steady.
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
                      "Press Enable Camera to begin."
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

import { useEffect, useRef, useState } from "react";
import {
  FilesetResolver,
  PoseLandmarker,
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
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";

const HOLD_MS = 850;
const TARGET_RADIUS = 0.13;

export default function TrainingSession({ onComplete, onExit }) {
  const challenge = ACTIVE_CHALLENGES[0];

  const [cameraState, setCameraState] = useState("idle");
  const [status, setStatus] = useState(
    "Enable the camera to begin."
  );
  const [movementState, setMovementState] = useState("waiting");
  const [accuracy, setAccuracy] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [errors, setErrors] = useState(0);
  const [holdProgress, setHoldProgress] = useState(0);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const targetRef = useRef(null);

  const streamRef = useRef(null);
  const poseRef = useRef(null);
  const frameRef = useRef(null);

  const lastVideoTimeRef = useRef(-1);
  const startTimeRef = useRef(0);
  const holdStartRef = useRef(0);
  const errorCountRef = useRef(0);
  const lastErrorRef = useRef(0);

  const accuracySamplesRef = useRef([]);
  const finishingRef = useRef(false);

  useEffect(() => {
    return () => {
      stopEverything();
    };
  }, []);

  const stopEverything = () => {
    if (frameRef.current) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current
        .getTracks()
        .forEach((track) => track.stop());

      streamRef.current = null;
    }

    if (poseRef.current) {
      poseRef.current.close();
      poseRef.current = null;
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  const drawPose = (landmarks, canvas, ctx) => {
    ctx.clearRect(
      0,
      0,
      canvas.width,
      canvas.height
    );

    if (!landmarks) {
      return;
    }

    const points = landmarks.map((landmark) => ({
      x: landmark.x * canvas.width,
      y: landmark.y * canvas.height,
    }));

    const connections = [
      [11, 12],
      [11, 13],
      [13, 15],
      [12, 14],
      [14, 16],
      [11, 23],
      [12, 24],
      [23, 24],
      [15, 17],
      [15, 19],
      [15, 21],
      [16, 18],
      [16, 20],
      [16, 22],
    ];

    ctx.lineWidth = 3;
    ctx.strokeStyle =
      movementStateRef.current === "success"
        ? "rgba(115, 255, 157, 0.95)"
        : "rgba(255, 255, 255, 0.8)";

    connections.forEach(([a, b]) => {
      if (!points[a] || !points[b]) {
        return;
      }

      ctx.beginPath();
      ctx.moveTo(points[a].x, points[a].y);
      ctx.lineTo(points[b].x, points[b].y);
      ctx.stroke();
    });

    ctx.fillStyle =
      movementStateRef.current === "success"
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

  const movementStateRef = useRef("waiting");

  const setMovement = (value) => {
    movementStateRef.current = value;
    setMovementState(value);
  };

  const updateTarget = (shoulder) => {
    if (!targetRef.current || !shoulder) {
      return;
    }

    const targetX = clamp(
      shoulder.x,
      0.18,
      0.82
    );

    const targetY = clamp(
      shoulder.y - 0.23,
      0.12,
      0.55
    );

    targetRef.current.style.left =
      `${(1 - targetX) * 100}%`;

    targetRef.current.style.top =
      `${targetY * 100}%`;

    return {
      x: targetX,
      y: targetY,
    };
  };

  const finishTask = () => {
    if (finishingRef.current) {
      return;
    }

    finishingRef.current = true;

    const duration = Math.max(
      0.1,
      (performance.now() -
        startTimeRef.current) /
        1000
    );

    const samples =
      accuracySamplesRef.current;

    const finalAccuracy =
      samples.length > 0
        ? Math.round(
            samples.reduce(
              (sum, value) => sum + value,
              0
            ) / samples.length
          )
        : accuracy;

    const finalErrors = errorCountRef.current;

    const score = calculateTaskScore({
      accuracy: finalAccuracy,
      duration,
      errors: finalErrors,
    });

    const result = {
      taskId: challenge.id,
      taskName: challenge.name,
      hand: challenge.hand,
      duration: Number(duration.toFixed(1)),
      accuracy: finalAccuracy,
      errors: finalErrors,
      attempts: finalErrors + 1,
      score,
      completed: true,
      timestamp: new Date().toISOString(),
    };

    stopEverything();

    onComplete({
      sessionId: Date.now(),
      date: new Date().toISOString(),
      duration,
      overallScore: score,
      averageAccuracy: finalAccuracy,
      averageTime: duration,
      totalErrors: finalErrors,
      tasks: [result],
    });
  };

  const processFrame = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const pose = poseRef.current;

    if (
      !video ||
      !canvas ||
      !pose ||
      video.readyState < 2
    ) {
      frameRef.current =
        requestAnimationFrame(processFrame);

      return;
    }

    if (
      video.currentTime !==
      lastVideoTimeRef.current
    ) {
      lastVideoTimeRef.current =
        video.currentTime;

      const result = pose.detectForVideo(
        video,
        performance.now()
      );

      const ctx = canvas.getContext("2d");

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      const landmarks =
        result.landmarks?.[0];

      drawPose(
        landmarks,
        canvas,
        ctx
      );

      if (!landmarks) {
        setMovement("waiting");
        setStatus(
          "Step fully into the camera frame."
        );
        setAccuracy(0);
        setHoldProgress(0);

        frameRef.current =
          requestAnimationFrame(processFrame);

        return;
      }

      const shoulder =
        landmarks[12];

      const wrist =
        landmarks[16];

      const oppositeWrist =
        landmarks[15];

      if (
        !shoulder ||
        !wrist ||
        shoulder.visibility < 0.5 ||
        wrist.visibility < 0.5
      ) {
        setMovement("waiting");
        setStatus(
          "Keep your right shoulder and hand visible."
        );
        setAccuracy(0);
        setHoldProgress(0);

        frameRef.current =
          requestAnimationFrame(processFrame);

        return;
      }

      const target =
        updateTarget(shoulder);

      if (!target) {
        frameRef.current =
          requestAnimationFrame(processFrame);

        return;
      }

      const wristDistance =
        distance(wrist, target);

      const currentAccuracy =
        accuracyFromDistance(
          wristDistance
        );

      setAccuracy(currentAccuracy);

      const inTarget =
        wristDistance <=
          TARGET_RADIUS &&
        wrist.y <
          shoulder.y - 0.04;

      const wrongHand =
        oppositeWrist &&
        oppositeWrist.visibility > 0.5 &&
        distance(
          oppositeWrist,
          target
        ) < TARGET_RADIUS;

      if (
        wrongHand &&
        !inTarget &&
        performance.now() -
          lastErrorRef.current >
          1500
      ) {
        lastErrorRef.current =
          performance.now();

        errorCountRef.current += 1;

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
            performance.now();
        }

        const held =
          performance.now() -
          holdStartRef.current;

        const progress = clamp(
          (held / HOLD_MS) * 100,
          0,
          100
        );

        setHoldProgress(progress);
        setMovement("holding");

        setStatus(
          progress >= 100
            ? "Great movement!"
            : "Hold steady..."
        );

        if (held >= HOLD_MS) {
          setMovement("success");
          setStatus(
            "Challenge complete ✓"
          );

          window.setTimeout(
            finishTask,
            350
          );
        }
      } else {
        holdStartRef.current = 0;
        setHoldProgress(0);
        setMovement("waiting");

        if (currentAccuracy >= 65) {
          setStatus(
            "Almost there — move your hand into the target."
          );
        } else {
          setStatus(
            "Raise your RIGHT hand into the target."
          );
        }
      }
    }

    frameRef.current =
      requestAnimationFrame(
        processFrame
      );
  };

  const startCamera = async () => {
    try {
      setCameraState("loading");
      setStatus(
        "Preparing MoveSync..."
      );

      const stream =
        await navigator.mediaDevices.getUserMedia(
          {
            video: {
              facingMode: "user",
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

      streamRef.current = stream;

      const vision =
        await FilesetResolver.forVisionTasks(
          WASM_URL
        );

      const pose =
        await PoseLandmarker.createFromOptions(
          vision,
          {
            baseOptions: {
              modelAssetPath:
                MODEL_URL,
              delegate: "CPU",
            },
            runningMode: "VIDEO",
            numPoses: 1,
            minPoseDetectionConfidence:
              0.5,
            minPosePresenceConfidence:
              0.5,
            minTrackingConfidence:
              0.5,
          }
        );

      poseRef.current = pose;

      const video =
        videoRef.current;

      video.srcObject =
        stream;

      await video.play();

      startTimeRef.current =
        performance.now();

      holdStartRef.current = 0;
      lastVideoTimeRef.current = -1;
      errorCountRef.current = 0;
      lastErrorRef.current = 0;
      accuracySamplesRef.current = [];
      finishingRef.current = false;

      setErrors(0);
      setElapsed(0);
      setAccuracy(0);
      setHoldProgress(0);
      setMovement("waiting");
      setPoseReady(true);
      setCameraState("ready");

      setStatus(
        challenge.instruction
      );

      const timer =
        window.setInterval(() => {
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
        }, 100);

      video.dataset.timer =
        String(timer);

      frameRef.current =
        requestAnimationFrame(
          processFrame
        );
    } catch (error) {
      console.error(error);

      stopEverything();

      setCameraState("error");

      if (
        error?.name ===
        "NotAllowedError"
      ) {
        setStatus(
          "Camera permission was blocked. Allow camera access and try again."
        );
      } else if (
        error?.name ===
        "NotFoundError"
      ) {
        setStatus(
          "No camera was found on this device."
        );
      } else {
        setStatus(
          "Camera could not be started. Check your browser permissions."
        );
      }
    }
  };

  const poseReady =
    cameraState === "ready";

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

            <div
              ref={targetRef}
              className={`movement-target ${
                movementState === "holding" ||
                movementState === "success"
                  ? "active"
                  : ""
              }`}
            >
              <span></span>
            </div>

            <div className="camera-badge">
              <span
                className={
                  poseReady
                    ? "live-dot"
                    : ""
                }
              />

              {poseReady
                ? "LIVE TRACKING"
                : "CAMERA"}
            </div>

            {cameraState === "idle" && (
              <div className="camera-overlay">
                <div className="camera-icon">
                  ◉
                </div>

                <h2>
                  Camera check
                </h2>

                <p>
                  MoveSync uses your camera
                  to track hand position.
                  Processing happens in
                  the browser.
                </p>

                <button
                  className="start-button"
                  onClick={startCamera}
                >
                  Enable Camera
                </button>
              </div>
            )}

            {cameraState === "loading" && (
              <div className="camera-overlay">
                <div className="loader"></div>

                <h2>
                  Preparing MoveSync
                </h2>

                <p>
                  Loading movement
                  tracking...
                </p>
              </div>
            )}

            {cameraState === "error" && (
              <div className="camera-overlay">
                <div className="camera-icon">
                  !
                </div>

                <h2>
                  Camera unavailable
                </h2>

                <p>
                  {status}
                </p>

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
                <div></div>
              </div>

              <h2>
                Raise your RIGHT hand
                into the target.
              </h2>

              <p className="challenge-copy">
                Position yourself so your
                upper body and both hands
                are visible. Follow the
                target and hold the correct
                position briefly.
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
                        width: `${holdProgress}%`,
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
                    {poseReady
                      ? "ON"
                      : "OFF"}
                  </strong>
                </div>
              </div>

              {poseReady && (
                <button
                  className="stop-button"
                  onClick={() => {
                    stopEverything();
                    setCameraState(
                      "idle"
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

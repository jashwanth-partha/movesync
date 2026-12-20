// Pure, deterministic hand-gesture classification helpers for MediaPipe Hand Landmarker.
// Works directly on normalized landmark arrays (21 points per hand).

export const GESTURE_LABELS = Object.freeze({
  none: "No hand detected",
  "open-palm": "Open palm · Wave",
  pinch: "Pinch · Grab & move",
  point: "Point · Guide",
  fist: "Closed hand",
  "swipe-left": "Swipe left",
  "swipe-right": "Swipe right",
  "two-hand": "Two hands · Burst",
});

function dist2D(a, b) {
  return Math.hypot((a?.x ?? 0) - (b?.x ?? 0), (a?.y ?? 0) - (b?.y ?? 0));
}

function isFingerExtended(landmarks, tipIdx, pipIdx, wristIdx = 0) {
  const wrist = landmarks[wristIdx];
  const tip = landmarks[tipIdx];
  const pip = landmarks[pipIdx];
  if (!wrist || !tip || !pip) return false;
  return dist2D(tip, wrist) > dist2D(pip, wrist) * 1.12;
}

export function classifyHandPose(landmarks, wasPinching = false) {
  if (!Array.isArray(landmarks) || landmarks.length < 21) {
    return {
      pose: "none",
      pinch: false,
      pinchDistance: Infinity,
      cursor: null,
      palmCenter: null,
      extendedCount: 0,
    };
  }

  const wrist = landmarks[0];
  const thumbTip = landmarks[4];
  const indexMcp = landmarks[5];
  const indexTip = landmarks[8];
  const middleMcp = landmarks[9];
  const pinkyMcp = landmarks[17];

  const pinchDistance = dist2D(thumbTip, indexTip);
  const pinch = wasPinching ? pinchDistance < 0.082 : pinchDistance < 0.056;

  const extended = [
    isFingerExtended(landmarks, 8, 6), // index
    isFingerExtended(landmarks, 12, 10), // middle
    isFingerExtended(landmarks, 16, 14), // ring
    isFingerExtended(landmarks, 20, 18), // pinky
  ];
  const extendedCount = extended.filter(Boolean).length;

  let pose = "open-palm";
  if (pinch) pose = "pinch";
  else if (extendedCount >= 3) pose = "open-palm";
  else if (extended[0] && extendedCount <= 2) pose = "point";
  else pose = "fist";

  const cursor = {
    x: (thumbTip.x + indexTip.x) * 0.5,
    y: (thumbTip.y + indexTip.y) * 0.5,
  };
  const palmCenter = {
    x: (wrist.x + indexMcp.x + middleMcp.x + pinkyMcp.x) * 0.25,
    y: (wrist.y + indexMcp.y + middleMcp.y + pinkyMcp.y) * 0.25,
  };

  return {
    pose,
    pinch,
    pinchDistance,
    cursor,
    palmCenter,
    extendedCount,
  };
}

export function detectHorizontalSwipe(history, nowMs, cooldownMs = 850, lastSwipeAt = 0) {
  if (!Array.isArray(history) || history.length < 3) return null;
  if (nowMs - lastSwipeAt < cooldownMs) return null;

  const recent = history.filter((pt) => nowMs - pt.t <= 360);
  if (recent.length < 2) return null;

  const first = recent[0];
  const last = recent[recent.length - 1];
  const dt = Math.max(16, last.t - first.t);
  const dx = last.x - first.x;
  const dy = last.y - first.y;
  const speedX = Math.abs(dx) / (dt / 1000);

  if (Math.abs(dx) >= 0.16 && Math.abs(dx) > Math.abs(dy) * 1.45 && speedX >= 0.65) {
    // Remember webcam x is mirrored when displayed to the user
    return dx < 0 ? "swipe-right" : "swipe-left";
  }
  return null;
}

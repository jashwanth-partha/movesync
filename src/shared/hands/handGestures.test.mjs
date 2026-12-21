import test from "node:test";
import assert from "node:assert/strict";
import { classifyHandPose, detectHorizontalSwipe, GESTURE_LABELS } from "./handGestures.mjs";

function makeLandmarks(positions) {
  const landmarks = [];
  for (let i = 0; i < 21; i += 1) {
    landmarks.push(positions[i] || { x: 0.5, y: 0.5 });
  }
  return landmarks;
}

test("classifyHandPose returns none for invalid input", () => {
  assert.equal(classifyHandPose([]).pose, "none");
  assert.equal(classifyHandPose(null).pose, "none");
  assert.equal(classifyHandPose([{ x: 0.5, y: 0.5 }]).pose, "none");
});

test("classifyHandPose detects pinch when thumb and index touch", () => {
  const landmarks = makeLandmarks([]);
  landmarks[4] = { x: 0.5, y: 0.5 };
  landmarks[8] = { x: 0.5, y: 0.5 };
  for (let i = 0; i < 21; i += 1) {
    if (i !== 4 && i !== 8) landmarks[i] = { x: 0.5, y: 0.5 };
  }
  const result = classifyHandPose(landmarks);
  assert.equal(result.pinch, true);
  assert.equal(result.pose, "pinch");
});

test("classifyHandPose detects open-palm when all fingers extended", () => {
  const landmarks = makeLandmarks([]);
  landmarks[0] = { x: 0.5, y: 0.5 };
  landmarks[4] = { x: 0.5, y: 0.1 };
  landmarks[8] = { x: 0.7, y: 0.1 };
  landmarks[12] = { x: 0.5, y: 0.1 };
  landmarks[16] = { x: 0.3, y: 0.1 };
  landmarks[20] = { x: 0.7, y: 0.1 };
  landmarks[3] = { x: 0.5, y: 0.4 };
  landmarks[6] = { x: 0.7, y: 0.4 };
  landmarks[10] = { x: 0.5, y: 0.4 };
  landmarks[14] = { x: 0.3, y: 0.4 };
  landmarks[18] = { x: 0.7, y: 0.4 };
  const result = classifyHandPose(landmarks);
  assert.equal(result.pinch, false);
  assert.equal(result.pose, "open-palm");
  assert.equal(result.extendedCount, 4);
});

test("classifyHandPose detects point when only index extended", () => {
  const landmarks = makeLandmarks([]);
  landmarks[0] = { x: 0.5, y: 0.5 };
  landmarks[8] = { x: 0.5, y: 0.1 };
  landmarks[6] = { x: 0.5, y: 0.4 };
  landmarks[4] = { x: 0.5, y: 0.5 };
  landmarks[3] = { x: 0.5, y: 0.5 };
  landmarks[12] = { x: 0.5, y: 0.5 };
  landmarks[10] = { x: 0.5, y: 0.5 };
  landmarks[16] = { x: 0.5, y: 0.5 };
  landmarks[14] = { x: 0.5, y: 0.5 };
  landmarks[20] = { x: 0.5, y: 0.5 };
  landmarks[18] = { x: 0.5, y: 0.5 };
  const result = classifyHandPose(landmarks);
  assert.equal(result.pose, "point");
  assert.equal(result.extendedCount, 1);
});

test("classifyHandPose detects fist when no fingers extended", () => {
  const landmarks = makeLandmarks([]);
  landmarks[0] = { x: 0.5, y: 0.5 };
  landmarks[4] = { x: 0.3, y: 0.5 };
  landmarks[8] = { x: 0.7, y: 0.5 };
  // PIP joints at distance from wrist, tips at same position (retracted)
  landmarks[6] = { x: 0.5, y: 0.4 };
  landmarks[8] = { x: 0.5, y: 0.4 };
  landmarks[10] = { x: 0.5, y: 0.4 };
  landmarks[12] = { x: 0.5, y: 0.4 };
  landmarks[14] = { x: 0.5, y: 0.4 };
  landmarks[16] = { x: 0.5, y: 0.4 };
  landmarks[18] = { x: 0.5, y: 0.4 };
  landmarks[20] = { x: 0.5, y: 0.4 };
  // Also place thumb pip
  landmarks[3] = { x: 0.4, y: 0.5 };
  const result = classifyHandPose(landmarks);
  assert.equal(result.pose, "fist");
  assert.equal(result.extendedCount, 0);
});
test("detectHorizontalSwipe returns null for insufficient history", () => {
  const now = performance.now();
  assert.equal(detectHorizontalSwipe([], now), null);
  assert.equal(detectHorizontalSwipe([{ x: 0.5, y: 0.5, t: 1000 }], 1000), null);
  assert.equal(
    detectHorizontalSwipe(
      [{ x: 0.5, y: 0.5, t: 1000 }, { x: 0.6, y: 0.5, t: 1010 }],
      1010
    ),
    null
  );
});

test("detectHorizontalSwipe returns null during cooldown", () => {
  const now = 2000;
  const history = [
    { x: 0.5, y: 0.5, t: 1000 },
    { x: 0.1, y: 0.5, t: 1010 },
  ];
  assert.equal(detectHorizontalSwipe(history, now, 850, 1900), null);
});

test("detectHorizontalSwipe detects swipe-right (webcam mirrored)", () => {
  const now = 5000;
  const history = [
    { x: 0.5, y: 0.5, t: now - 200 },
    { x: 0.2, y: 0.5, t: now - 100 },
    { x: 0.1, y: 0.5, t: now },
  ];
  assert.equal(detectHorizontalSwipe(history, now, 850, 0), "swipe-right");
});

test("detectHorizontalSwipe detects swipe-left (webcam mirrored)", () => {
  const now = 5000;
  const history = [
    { x: 0.1, y: 0.5, t: now - 200 },
    { x: 0.5, y: 0.5, t: now - 100 },
    { x: 0.6, y: 0.5, t: now },
  ];
  assert.equal(detectHorizontalSwipe(history, now, 850, 0), "swipe-left");
});

test("detectHorizontalSwipe ignores slow movement", () => {
  const now = 10000;
  const history = [
    { x: 0.5, y: 0.5, t: now - 5000 },
    { x: 0.2, y: 0.5, t: now - 2500 },
    { x: 0.1, y: 0.5, t: now },
  ];
  assert.equal(detectHorizontalSwipe(history, now, 850, 0), null);
});

test("detectHorizontalSwipe ignores mostly vertical movement", () => {
  const now = 5000;
  const history = [
    { x: 0.5, y: 0.5, t: now - 200 },
    { x: 0.45, y: 0.1, t: now - 100 },
    { x: 0.4, y: 0.0, t: now },
  ];
  assert.equal(detectHorizontalSwipe(history, now, 850, 0), null);
});

test("detectHorizontalSwipe filters history to last 360ms", () => {
  const now = 5000;
  const history = [
    { x: 0.5, y: 0.5, t: now - 500 },
    { x: 0.2, y: 0.5, t: now - 200 },
    { x: 0.1, y: 0.5, t: now - 100 },
    { x: 0.0, y: 0.5, t: now },
  ];
  assert.equal(detectHorizontalSwipe(history, now, 850, 0), "swipe-right");
});

test("GESTURE_LABELS contains expected entries", () => {
  assert.equal(GESTURE_LABELS.none, "No hand detected");
  assert.equal(GESTURE_LABELS.pinch, "Pinch · Grab & move");
  assert.equal(GESTURE_LABELS["open-palm"], "Open palm · Wave");
  assert.equal(GESTURE_LABELS.point, "Point · Guide");
  assert.equal(GESTURE_LABELS.fist, "Closed hand");
  assert.equal(GESTURE_LABELS["swipe-left"], "Swipe left");
  assert.equal(GESTURE_LABELS["swipe-right"], "Swipe right");
  assert.equal(GESTURE_LABELS["two-hand"], "Two hands · Burst");
});
import assert from "node:assert/strict";
import test from "node:test";
import { classifyHandPose, detectHorizontalSwipe } from "./handGestures.mjs";

function makeHand({ pinchDist = 0.2, extended = [true, true, true, true] } = {}) {
  const lm = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.6 }));
  // Wrist
  lm[0] = { x: 0.5, y: 0.85 };
  // MCPs
  lm[5] = { x: 0.44, y: 0.62 };
  lm[9] = { x: 0.5, y: 0.6 };
  lm[13] = { x: 0.56, y: 0.62 };
  lm[17] = { x: 0.62, y: 0.66 };
  // Finger PIP/TIP pairs
  const pairs = [
    [6, 8, 0.44],
    [10, 12, 0.5],
    [14, 16, 0.56],
    [18, 20, 0.62],
  ];
  pairs.forEach(([pip, tip, x], idx) => {
    lm[pip] = { x, y: 0.52 };
    lm[tip] = extended[idx] ? { x, y: 0.34 } : { x, y: 0.64 };
  });
  // Thumb relative to index tip
  lm[4] = { x: lm[8].x - pinchDist, y: lm[8].y };
  return lm;
}

test("classifyHandPose returns none for missing landmarks", () => {
  assert.equal(classifyHandPose(null).pose, "none");
  assert.equal(classifyHandPose([]).pose, "none");
});

test("classifyHandPose detects open palm", () => {
  const res = classifyHandPose(makeHand({ pinchDist: 0.22, extended: [true, true, true, true] }));
  assert.equal(res.pose, "open-palm");
  assert.equal(res.pinch, false);
  assert.equal(res.extendedCount, 4);
});

test("classifyHandPose detects pinch with hysteresis", () => {
  const tight = makeHand({ pinchDist: 0.04 });
  assert.equal(classifyHandPose(tight, false).pose, "pinch");
  assert.equal(classifyHandPose(tight, false).pinch, true);

  const mid = makeHand({ pinchDist: 0.07 });
  assert.equal(classifyHandPose(mid, false).pinch, false);
  assert.equal(classifyHandPose(mid, true).pinch, true);
});

test("classifyHandPose detects point and fist", () => {
  assert.equal(classifyHandPose(makeHand({ pinchDist: 0.2, extended: [true, false, false, false] })).pose, "point");
  assert.equal(classifyHandPose(makeHand({ pinchDist: 0.2, extended: [false, false, false, false] })).pose, "fist");
});

test("detectHorizontalSwipe returns mirrored left/right swipes and respects cooldown", () => {
  const historyRight = [
    { x: 0.72, y: 0.5, t: 1000 },
    { x: 0.58, y: 0.5, t: 1120 },
    { x: 0.44, y: 0.51, t: 1240 },
  ];
  assert.equal(detectHorizontalSwipe(historyRight, 1240, 850, 0), "swipe-right");
  assert.equal(detectHorizontalSwipe(historyRight, 1240, 850, 800), null);

  const historyLeft = [
    { x: 0.3, y: 0.5, t: 2000 },
    { x: 0.46, y: 0.5, t: 2100 },
    { x: 0.62, y: 0.5, t: 2220 },
  ];
  assert.equal(detectHorizontalSwipe(historyLeft, 2220, 850, 0), "swipe-left");
});

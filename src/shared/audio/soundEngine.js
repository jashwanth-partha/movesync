// Synthesized Web Audio sound engine.
// Muted by default so nothing autoplays. Every sound is generated procedurally
// (no external audio files required).

let audioContext = null;
let enabled = false;
const listeners = new Set();

function notify() {
  listeners.forEach((listener) => listener(enabled));
}

function getAudioContext() {
  if (audioContext) return audioContext;
  const Ctor =
    globalThis.AudioContext || globalThis.webkitAudioContext || null;
  if (!Ctor) return null;
  try {
    audioContext = new Ctor();
    return audioContext;
  } catch {
    return null;
  }
}

export function isSoundSupported() {
  return Boolean(globalThis.AudioContext || globalThis.webkitAudioContext);
}

export function isSoundEnabled() {
  return enabled;
}

export function subscribeSound(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setSoundEnabled(nextEnabled) {
  const desired = Boolean(nextEnabled);
  if (desired) {
    const ctx = getAudioContext();
    if (!ctx) {
      enabled = false;
      notify();
      return false;
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    enabled = true;
    notify();
    playSelect();
    return true;
  }

  enabled = false;
  notify();
  return false;
}

export function toggleSound() {
  return setSoundEnabled(!enabled);
}

function playTone({
  frequency = 440,
  endFrequency = null,
  duration = 0.14,
  gainPeak = 0.06,
  type = "sine",
  delay = 0,
}) {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx || ctx.state !== "running") return;

  try {
    const start = ctx.currentTime + delay;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (endFrequency !== null) {
      oscillator.frequency.exponentialRampToValueAtTime(
        Math.max(40, endFrequency),
        start + duration,
      );
    }

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(gainPeak, start + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  } catch {
    // Audio playback must never break interaction flow.
  }
}

export function playSelect() {
  playTone({ frequency: 520, endFrequency: 640, duration: 0.09, gainPeak: 0.04 });
}

export function playBounce() {
  playTone({ frequency: 240, endFrequency: 460, duration: 0.16, gainPeak: 0.055, type: "triangle" });
}

export function playLantern(combo = 1) {
  const step = Math.min(combo, 8);
  const base = 392 * Math.pow(1.06, step);
  playTone({ frequency: base, endFrequency: base * 1.15, duration: 0.22, gainPeak: 0.055 });
  playTone({ frequency: base * 1.5, duration: 0.28, gainPeak: 0.028, delay: 0.04 });
}

export function playSave() {
  playTone({ frequency: 440, duration: 0.12, gainPeak: 0.045 });
  playTone({ frequency: 554.37, duration: 0.18, gainPeak: 0.04, delay: 0.07 });
}

export function playCelebration() {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((frequency, index) => {
    playTone({
      frequency,
      duration: 0.34,
      gainPeak: 0.05,
      type: "triangle",
      delay: index * 0.085,
    });
  });
}

export function playChime(frequency = 523.25) {
  playTone({ frequency, duration: 0.24, gainPeak: 0.045, type: "sine" });
  playTone({ frequency: frequency * 1.5, duration: 0.28, gainPeak: 0.022, type: "triangle", delay: 0.03 });
}

export function playSuccess() {
  playTone({ frequency: 523.25, duration: 0.16, gainPeak: 0.048, type: "triangle" });
  playTone({ frequency: 659.25, duration: 0.22, gainPeak: 0.048, type: "triangle", delay: 0.09 });
  playTone({ frequency: 783.99, duration: 0.28, gainPeak: 0.045, type: "sine", delay: 0.18 });
}

export function playCharacterGreeting(creatureId) {
  if (creatureId === "blob") {
    playTone({ frequency: 290, endFrequency: 430, duration: 0.14, gainPeak: 0.05, type: "sine" });
    playTone({ frequency: 410, endFrequency: 520, duration: 0.12, gainPeak: 0.04, delay: 0.08 });
  } else if (creatureId === "bunny") {
    playTone({ frequency: 520, endFrequency: 740, duration: 0.1, gainPeak: 0.045, type: "triangle" });
    playTone({ frequency: 660, endFrequency: 880, duration: 0.12, gainPeak: 0.04, delay: 0.07 });
  } else {
    playTone({ frequency: 440, duration: 0.09, gainPeak: 0.04, type: "square" });
    playTone({ frequency: 659.25, duration: 0.14, gainPeak: 0.032, type: "sine", delay: 0.07 });
  }
}

// UI sounds, synthesised with the Web Audio API: no audio files, nothing to download,
// a few hundred bytes per sound. Copy this file next to any block that plays sound.
//
//   import { playSound } from "@/lib/sound";
//   onClick={() => playSound("click")}
//
// Sounds are short (30–400 ms), soft and tuned to one musical scale so that several
// in a row (a slider ticking, a list of toggles) sound like one instrument instead of noise.
// The AudioContext is created on the first call, which browsers only allow inside a user
// gesture; calls before that are ignored. Sound can be muted and the volume set globally,
// and the choice is kept in localStorage.

export type SoundName =
  | "click" | "tap" | "press" | "release" | "toggle-on" | "toggle-off" | "check" | "uncheck"
  | "tick" | "pop" | "open" | "close" | "swipe" | "whoosh" | "drop" | "type" | "send" | "receive"
  | "notify" | "success" | "error" | "warning" | "delete" | "unlock" | "lock" | "select" | "hover" | "refresh";

export const SOUND_NAMES: SoundName[] = [
  "click", "tap", "press", "release", "toggle-on", "toggle-off", "check", "uncheck", "tick", "pop",
  "open", "close", "swipe", "whoosh", "drop", "type", "send", "receive", "notify", "success",
  "error", "warning", "delete", "unlock", "lock", "select", "hover", "refresh",
];

const KEY_ON = "mb-sound";
const KEY_VOL = "mb-sound-volume";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;
let enabled = (() => {
  try { return localStorage.getItem(KEY_ON) !== "off"; } catch { return true; }
})();
let volume = (() => {
  try { const v = Number(localStorage.getItem(KEY_VOL)); return Number.isFinite(v) && v > 0 ? Math.min(1, v) : 0.6; } catch { return 0.6; }
})();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const soundState = {
  subscribe(on: () => void) { listeners.add(on); return () => { listeners.delete(on); }; },
  enabled: () => enabled,
  volume: () => volume,
};
export function setSoundEnabled(on: boolean) {
  enabled = on;
  try { localStorage.setItem(KEY_ON, on ? "on" : "off"); } catch { /* private mode */ }
  emit();
}
export function setSoundVolume(v: number) {
  volume = Math.min(1, Math.max(0, v));
  try { localStorage.setItem(KEY_VOL, String(volume)); } catch { /* private mode */ }
  if (master) master.gain.value = volume;
  emit();
}

function audio() {
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = volume;
    // A gentle limiter so overlapping sounds never clip.
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.12;
    master.connect(comp).connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

// Pentatonic scale (Hz) so stacked sounds stay consonant.
const N = { c5: 523.25, d5: 587.33, e5: 659.25, g5: 783.99, a5: 880, c6: 1046.5, d6: 1174.66, e6: 1318.51, g6: 1567.98, a4: 440, g4: 392, e4: 329.63, d4: 293.66, c4: 261.63 };

type Tone = { f: number; to?: number; at?: number; dur: number; type?: OscillatorType; gain?: number; attack?: number; detune?: number };

function tone(c: AudioContext, t0: number, o: Tone) {
  const osc = c.createOscillator();
  const g = c.createGain();
  const start = t0 + (o.at ?? 0);
  osc.type = o.type ?? "sine";
  osc.frequency.setValueAtTime(o.f, start);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, start + o.dur);
  if (o.detune) osc.detune.value = o.detune;
  const peak = o.gain ?? 0.3;
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(peak, start + (o.attack ?? 0.004));
  g.gain.exponentialRampToValueAtTime(0.0001, start + o.dur);
  osc.connect(g).connect(master!);
  osc.start(start);
  osc.stop(start + o.dur + 0.03);
}

/** A burst of filtered noise: the "body" of a mechanical click. */
function noise(c: AudioContext, t0: number, o: { at?: number; dur: number; freq: number; q?: number; gain?: number; type?: BiquadFilterType; to?: number }) {
  if (!noiseBuffer) {
    noiseBuffer = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate);
    const d = noiseBuffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = c.createBufferSource();
  src.buffer = noiseBuffer;
  const f = c.createBiquadFilter();
  f.type = o.type ?? "bandpass";
  const start = t0 + (o.at ?? 0);
  f.frequency.setValueAtTime(o.freq, start);
  if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, start + o.dur);
  f.Q.value = o.q ?? 1.2;
  const g = c.createGain();
  g.gain.setValueAtTime(o.gain ?? 0.25, start);
  g.gain.exponentialRampToValueAtTime(0.0001, start + o.dur);
  src.connect(f).connect(g).connect(master!);
  src.start(start, Math.random() * 0.2);
  src.stop(start + o.dur + 0.03);
}

const RECIPES: Record<SoundName, (c: AudioContext, t: number, v: number) => void> = {
  // A crisp, soft mechanical click: a tiny noise tick plus a short low "thock".
  click: (c, t) => { noise(c, t, { dur: 0.018, freq: 3200, q: 0.9, gain: 0.32 }); tone(c, t, { f: 210, to: 120, dur: 0.05, gain: 0.35, type: "triangle" }); },
  tap: (c, t) => { tone(c, t, { f: 880, to: 620, dur: 0.045, gain: 0.22 }); noise(c, t, { dur: 0.012, freq: 4500, gain: 0.12 }); },
  press: (c, t) => { noise(c, t, { dur: 0.02, freq: 2400, gain: 0.28 }); tone(c, t, { f: 170, to: 95, dur: 0.07, gain: 0.4, type: "triangle" }); },
  release: (c, t) => { noise(c, t, { dur: 0.014, freq: 4200, gain: 0.2 }); tone(c, t, { f: 260, to: 190, dur: 0.04, gain: 0.22, type: "triangle" }); },
  "toggle-on": (c, t) => { tone(c, t, { f: N.c5, dur: 0.07, gain: 0.22 }); tone(c, t, { f: N.g5, at: 0.05, dur: 0.12, gain: 0.26 }); noise(c, t, { dur: 0.012, freq: 3600, gain: 0.12 }); },
  "toggle-off": (c, t) => { tone(c, t, { f: N.g5, dur: 0.07, gain: 0.2 }); tone(c, t, { f: N.c5, at: 0.05, dur: 0.12, gain: 0.22 }); noise(c, t, { dur: 0.012, freq: 2800, gain: 0.1 }); },
  check: (c, t) => { tone(c, t, { f: N.e5, dur: 0.06, gain: 0.2 }); tone(c, t, { f: N.a5, at: 0.045, dur: 0.1, gain: 0.26 }); },
  uncheck: (c, t) => { tone(c, t, { f: N.a5, dur: 0.05, gain: 0.16 }); tone(c, t, { f: N.e5, at: 0.04, dur: 0.07, gain: 0.16 }); },
  // A slider/stepper tick: pitch follows `v` (0..1) so dragging "plays" the scale.
  tick: (c, t, v) => { const notes = [N.c5, N.d5, N.e5, N.g5, N.a5, N.c6, N.d6, N.e6]; tone(c, t, { f: notes[Math.round(v * (notes.length - 1))], dur: 0.04, gain: 0.18, type: "triangle" }); noise(c, t, { dur: 0.008, freq: 5000, gain: 0.08 }); },
  pop: (c, t) => { tone(c, t, { f: 420, to: 900, dur: 0.09, gain: 0.3 }); noise(c, t, { dur: 0.02, freq: 1800, gain: 0.12 }); },
  open: (c, t) => { tone(c, t, { f: 330, to: 660, dur: 0.14, gain: 0.2 }); noise(c, t, { dur: 0.12, freq: 1200, to: 3000, q: 0.7, gain: 0.08 }); },
  close: (c, t) => { tone(c, t, { f: 660, to: 330, dur: 0.12, gain: 0.18 }); noise(c, t, { dur: 0.1, freq: 3000, to: 1000, q: 0.7, gain: 0.07 }); },
  swipe: (c, t) => { noise(c, t, { dur: 0.14, freq: 900, to: 4200, q: 0.8, gain: 0.16 }); },
  whoosh: (c, t) => { noise(c, t, { dur: 0.32, freq: 500, to: 3800, q: 0.6, gain: 0.2 }); noise(c, t, { at: 0.12, dur: 0.22, freq: 3800, to: 600, q: 0.6, gain: 0.12 }); },
  drop: (c, t) => { tone(c, t, { f: 520, to: 140, dur: 0.16, gain: 0.34, type: "sine" }); noise(c, t, { dur: 0.02, freq: 1500, gain: 0.14 }); },
  type: (c, t, v) => { noise(c, t, { dur: 0.016, freq: 2200 + v * 1800, q: 1.4, gain: 0.26 }); tone(c, t, { f: 150 + v * 60, to: 90, dur: 0.035, gain: 0.22, type: "triangle" }); },
  send: (c, t) => { tone(c, t, { f: N.e5, to: N.a5, dur: 0.1, gain: 0.2 }); tone(c, t, { f: N.a5, to: N.e6, at: 0.07, dur: 0.14, gain: 0.2 }); noise(c, t, { at: 0.04, dur: 0.16, freq: 1500, to: 5000, q: 0.7, gain: 0.07 }); },
  receive: (c, t) => { tone(c, t, { f: N.g5, dur: 0.1, gain: 0.2 }); tone(c, t, { f: N.d5, at: 0.09, dur: 0.16, gain: 0.22 }); },
  notify: (c, t) => { tone(c, t, { f: N.e6, dur: 0.18, gain: 0.18, type: "sine" }); tone(c, t, { f: N.a5, at: 0.11, dur: 0.3, gain: 0.2, type: "sine" }); },
  success: (c, t) => { [N.c5, N.e5, N.g5, N.c6].forEach((f, i) => tone(c, t, { f, at: i * 0.07, dur: 0.22 - i * 0.02, gain: 0.2 })); },
  error: (c, t) => { tone(c, t, { f: 196, dur: 0.14, gain: 0.26, type: "square", detune: -8 }); tone(c, t, { f: 147, at: 0.12, dur: 0.22, gain: 0.26, type: "square", detune: 8 }); },
  warning: (c, t) => { tone(c, t, { f: 440, dur: 0.1, gain: 0.2, type: "triangle" }); tone(c, t, { f: 440, at: 0.14, dur: 0.1, gain: 0.2, type: "triangle" }); },
  delete: (c, t) => { noise(c, t, { dur: 0.22, freq: 3200, to: 300, q: 0.5, gain: 0.24, type: "lowpass" }); tone(c, t, { f: 240, to: 70, dur: 0.18, gain: 0.26, type: "triangle" }); },
  unlock: (c, t) => { noise(c, t, { dur: 0.014, freq: 4200, gain: 0.2 }); tone(c, t, { f: 300, to: 520, at: 0.03, dur: 0.1, gain: 0.2, type: "triangle" }); tone(c, t, { f: N.a5, at: 0.1, dur: 0.14, gain: 0.2 }); },
  lock: (c, t) => { tone(c, t, { f: 520, to: 300, dur: 0.07, gain: 0.2, type: "triangle" }); noise(c, t, { at: 0.06, dur: 0.02, freq: 2400, gain: 0.28 }); tone(c, t, { f: 140, at: 0.06, dur: 0.06, gain: 0.32, type: "triangle" }); },
  select: (c, t) => { tone(c, t, { f: N.d6, dur: 0.05, gain: 0.16, type: "triangle" }); noise(c, t, { dur: 0.01, freq: 4800, gain: 0.08 }); },
  hover: (c, t) => { tone(c, t, { f: N.g6, dur: 0.025, gain: 0.07, type: "sine" }); },
  refresh: (c, t) => { tone(c, t, { f: N.c5, to: N.g5, dur: 0.12, gain: 0.18 }); tone(c, t, { f: N.g5, to: N.c6, at: 0.1, dur: 0.16, gain: 0.2 }); },
};

let last: Partial<Record<SoundName, number>> = {};

/**
 * Play a UI sound. `value` (0–1) steers pitched sounds ("tick", "type"). Calls are
 * rate-limited per sound (24 ms) so a fast drag cannot pile up voices, and are
 * ignored while muted or before the first user gesture.
 */
export function playSound(name: SoundName, value = 0.5) {
  if (!enabled || typeof window === "undefined") return;
  const now = performance.now();
  if (now - (last[name] ?? 0) < 24) return;
  last[name] = now;
  const c = audio();
  if (!c || c.state !== "running") return;
  RECIPES[name](c, c.currentTime + 0.001, Math.min(1, Math.max(0, value)));
}

/** Handlers for the common press / release pair on any element. */
export const pressSounds = {
  onPointerDown: () => playSound("press"),
  onPointerUp: () => playSound("release"),
};

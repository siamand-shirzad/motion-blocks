// Piano: a small playable keyboard with a Web Audio synth (no samples, no
// network). Press a key and it sinks with a spring while the note's name
// floats up from it; drag across the keys to glide from note to note. With
// the keyboard focused, play it from your computer keys: A S D F G H J K for
// the white keys and W E T Y U for the black ones (Z / X shift the octave).
// The sound starts on the first press, as browsers require. Piano keys run
// low to high left to right in every language, so the keyboard stays LTR.

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, motion } from "motion/react";

import { cn } from "@/lib/cn";

export type PianoProps = {
  /** Number of octaves shown, 1 or 2. */
  octaves?: number;
  /** Oscillator shape. */
  wave?: OscillatorType;
  /** How long a note rings after release, in ms. */
  release?: number;
  /** Output level, 0 to 100. */
  volume?: number;
  className?: string;
};

const NAMES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
const WHITE = [0, 2, 4, 5, 7, 9, 11];
const KEYMAP: Record<string, number> = { a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, y: 8, h: 9, u: 10, j: 11, k: 12, o: 13, l: 14, p: 15, ";": 16 };
const W = 20;
const B = 13;

type Voice = { osc: OscillatorNode; gain: GainNode };
type Floater = { id: number; semi: number };

export function Piano({ octaves = 2, wave = "triangle", release = 600, volume = 60, className }: PianoProps) {
  const count = Math.max(1, Math.min(2, Math.round(octaves)));
  const semis = Array.from({ length: count * 12 + 1 }, (_, i) => i); // ends on a top C
  const whites = semis.filter((s) => WHITE.includes(s % 12));
  const [down, setDown] = useState<Set<number>>(() => new Set());
  const [floaters, setFloaters] = useState<Floater[]>([]);
  const [shift, setShift] = useState(0); // keyboard octave shift
  const ctx = useRef<AudioContext | null>(null);
  const voices = useRef(new Map<number, Voice>());
  const settings = useRef({ wave, release, volume });
  settings.current = { wave, release, volume };
  const nextId = useRef(0);
  const floatTimers = useRef<number[]>([]);

  useEffect(
    () => () => {
      floatTimers.current.forEach((t) => window.clearTimeout(t));
      voices.current.forEach((v) => v.osc.stop());
      void ctx.current?.close();
    },
    [],
  );

  const start = (semi: number) => {
    if (semi < 0 || semi > count * 12 || voices.current.has(semi)) return;
    const ac = (ctx.current ??= new AudioContext());
    void ac.resume();
    const { wave: type, volume: vol } = settings.current;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.value = 261.63 * 2 ** (semi / 12);
    gain.gain.setValueAtTime(0, ac.currentTime);
    gain.gain.linearRampToValueAtTime((vol / 100) * 0.25, ac.currentTime + 0.012);
    gain.gain.setTargetAtTime((vol / 100) * 0.16, ac.currentTime + 0.02, 0.3); // a gentle decay to sustain
    osc.connect(gain).connect(ac.destination);
    osc.start();
    voices.current.set(semi, { osc, gain });
    setDown((d) => new Set(d).add(semi));
    const id = nextId.current++;
    setFloaters((f) => [...f.slice(-6), { id, semi }]);
    floatTimers.current = [...floatTimers.current.slice(-12), window.setTimeout(() => setFloaters((f) => f.filter((x) => x.id !== id)), 700)];
  };
  const stop = (semi: number) => {
    const v = voices.current.get(semi);
    if (!v || !ctx.current) return;
    const t = ctx.current.currentTime;
    const r = settings.current.release / 1000;
    v.gain.gain.cancelScheduledValues(t);
    v.gain.gain.setValueAtTime(v.gain.gain.value, t);
    v.gain.gain.setTargetAtTime(0, t, Math.max(0.01, r / 4));
    v.osc.stop(t + r + 0.05);
    voices.current.delete(semi);
    setDown((d) => {
      const n = new Set(d);
      n.delete(semi);
      return n;
    });
  };

  // Pointer glissando: whichever key is under the pointer sounds.
  const current = useRef<number | null>(null);
  const keyAt = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-semi]");
    return el ? Number(el.dataset.semi) : null;
  };
  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const k = keyAt(e.clientX, e.clientY);
    current.current = k;
    if (k !== null) start(k);
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const k = keyAt(e.clientX, e.clientY);
    if (k === current.current) return;
    if (current.current !== null) stop(current.current);
    current.current = k;
    if (k !== null) start(k);
  };
  const onUp = () => {
    if (current.current !== null) stop(current.current);
    current.current = null;
  };

  const keyFor = (e: React.KeyboardEvent) => {
    const k = KEYMAP[e.key.toLowerCase()];
    return k === undefined ? null : k + shift * 12;
  };

  return (
    <div className={cn("flex flex-col items-center gap-2", className)}>
      <div
        dir="ltr"
        role="group"
        tabIndex={0}
        aria-label="Piano. Play with A to K for white keys and W, E, T, Y, U for black keys; Z and X change octave."
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onKeyDown={(e) => {
          if (e.repeat) return;
          if (e.key.toLowerCase() === "z") return setShift((s) => Math.max(0, s - 1));
          if (e.key.toLowerCase() === "x") return setShift((s) => Math.min(count - 1, s + 1));
          const k = keyFor(e);
          if (k !== null) start(k);
        }}
        onKeyUp={(e) => {
          const k = keyFor(e);
          if (k !== null) stop(k);
        }}
        onBlur={(e) => {
          if (e.currentTarget.contains(e.relatedTarget)) return;
          voices.current.forEach((_, s) => stop(s));
        }}
        className="relative touch-none select-none rounded-xl border bg-foreground/90 p-1.5 pt-7 shadow-raised focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        {/* Note names float up out of the keys. */}
        <div aria-hidden className="pointer-events-none absolute inset-x-1.5 top-1 h-6">
          <AnimatePresence>
            {floaters.map((f) => {
              const white = WHITE.includes(f.semi % 12);
              const left = white ? whites.indexOf(f.semi) * W + W / 2 : whites.indexOf(f.semi - 1) * W + W;
              return (
                <motion.span
                  key={f.id}
                  className="absolute top-0 -translate-x-1/2 text-[10px] font-semibold text-background"
                  style={{ left }}
                  initial={{ y: 14, opacity: 0, scale: 0.6 }}
                  animate={{ y: -2, opacity: 1, scale: 1 }}
                  exit={{ y: -10, opacity: 0 }}
                  transition={{ type: "spring", stiffness: 400, damping: 22 }}
                >
                  {NAMES[f.semi % 12]}
                </motion.span>
              );
            })}
          </AnimatePresence>
        </div>

        <div className="relative flex" style={{ height: 112 }}>
          {whites.map((s) => (
            <motion.button
              key={s}
              type="button"
              tabIndex={-1}
              data-semi={s}
              aria-label={`${NAMES[s % 12]}${4 + Math.floor(s / 12)}`}
              className={cn("relative h-full rounded-b-md border-x border-foreground/20 bg-card", down.has(s) && "bg-accent")}
              style={{ width: W, originY: 0 }}
              animate={{ scaleY: down.has(s) ? 0.97 : 1, boxShadow: down.has(s) ? "inset 0 -2px 0 var(--primary)" : "inset 0 -6px 0 var(--muted)" }}
              transition={{ type: "spring", stiffness: 700, damping: 30 }}
            >
              {s % 12 === 0 && <span className="absolute inset-x-0 bottom-2 text-center text-[9px] font-medium text-muted-foreground">C{4 + Math.floor(s / 12)}</span>}
            </motion.button>
          ))}
          {semis
            .filter((s) => !WHITE.includes(s % 12))
            .map((s) => (
              <motion.button
                key={s}
                type="button"
                tabIndex={-1}
                data-semi={s}
                aria-label={`${NAMES[s % 12]}${4 + Math.floor(s / 12)}`}
                className={cn("absolute top-0 z-10 h-[64%] rounded-b-[4px] bg-foreground", down.has(s) && "bg-primary")}
                style={{ width: B, left: (whites.indexOf(s - 1) + 1) * W - B / 2, originY: 0 }}
                animate={{ scaleY: down.has(s) ? 0.95 : 1, boxShadow: down.has(s) ? "inset 0 -2px 0 oklch(1 0 0 / 0.15)" : "inset 0 -5px 0 oklch(1 0 0 / 0.12)" }}
                transition={{ type: "spring", stiffness: 700, damping: 30 }}
              />
            ))}
        </div>
      </div>
      <p className="text-xs text-muted-foreground">Press, drag across, or focus and type A–K</p>
    </div>
  );
}

// Goo record: a record button made of liquid. Press it and the red drop
// stretches into a pill with a running clock, while small droplets bud off
// its end, wander and melt back in, joined by an SVG "goo" filter (blur, then
// a sharp alpha threshold). Press again to stop: the pill draws back into a
// drop and the take is listed below. The button is a real <button> with
// aria-pressed; the timer is announced only when a take is saved. Text sits
// on its own layer above the filter so it stays sharp. Grows toward the
// inline end, and the droplets bud off that end, so it mirrors in RTL.

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";

import { cn } from "@/lib/cn";

export type GooRecordProps = {
  onStop?: (seconds: number) => void;
  /** How sticky the liquid is: blur radius of the goo filter, 3 to 8. */
  goo?: number;
  /** Number of droplets that bud off while recording, 0 to 4. */
  droplets?: number;
  /** How lively the drop stretches, 0 (none) to 100. */
  bounce?: number;
  className?: string;
};

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const DROP = 56;
const PILL = 148;

export function GooRecord({ onStop, goo = 6, droplets = 3, bounce = 50, className }: GooRecordProps) {
  const id = useId().replace(/:/g, "");
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [saved, setSaved] = useState<number | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const [sign, setSign] = useState(1);
  useLayoutEffect(() => {
    if (root.current) setSign(getComputedStyle(root.current).direction === "rtl" ? -1 : 1);
  }, []);

  useEffect(() => {
    if (!recording) return;
    const t = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [recording]);

  const toggle = () => {
    if (recording) {
      setSaved(seconds);
      onStop?.(seconds);
    } else {
      setSeconds(0);
      setSaved(null);
    }
    setRecording(!recording);
  };

  const width = recording ? PILL : DROP;
  const spring = { type: "spring" as const, stiffness: 260, damping: 22 - bounce * 0.14, mass: 0.9 };
  const count = Math.max(0, Math.min(4, Math.round(droplets)));

  return (
    <div ref={root} className={cn("flex flex-col items-center gap-3", className)}>
      <svg aria-hidden className="absolute size-0">
        <defs>
          <filter id={`goo-${id}`}>
            <feGaussianBlur in="SourceGraphic" stdDeviation={goo} result="blur" />
            <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7" result="goo" />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
      </svg>

      <div className="relative flex items-center justify-center" style={{ width: PILL + 70, height: DROP + 40 }}>
        {/* The liquid layer. Padding gives the blur room so the edges are not clipped. */}
        <div aria-hidden className="absolute inset-0 flex items-center justify-center" style={{ filter: `url(#goo-${id})` }}>
          <motion.div className="relative bg-destructive" style={{ height: DROP, borderRadius: DROP / 2 }} initial={false} animate={{ width }} transition={spring}>
            {Array.from({ length: count }, (_, i) => (
              <motion.span
                key={i}
                className="absolute top-1/2 rounded-full bg-destructive"
                style={{ width: 24 - i * 2, height: 24 - i * 2, marginTop: -(12 - i), insetInlineEnd: 8 + i * 6 }}
                initial={false}
                animate={
                  recording
                    ? { x: [0, sign * (26 + i * 8), sign * 4, 0], y: [0, (i % 2 ? 1 : -1) * (10 + i * 3), 0, 0] }
                    : { x: 0, y: 0 }
                }
                transition={recording ? { duration: 2.2 + i * 0.5, delay: 0.3 + i * 0.35, repeat: Infinity, ease: "easeInOut" } : spring}
              />
            ))}
          </motion.div>
        </div>

        {/* The sharp layer: the real button, sized like the liquid under it. */}
        <motion.button
          type="button"
          aria-pressed={recording}
          aria-label={recording ? "Stop recording" : "Start recording"}
          onClick={toggle}
          whileTap={{ scale: 0.94 }}
          initial={false}
          animate={{ width }}
          transition={spring}
          style={{ height: DROP, borderRadius: DROP / 2 }}
          className="relative z-10 flex items-center justify-center gap-2.5 overflow-hidden text-primary-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <motion.span
            className="shrink-0 bg-primary-foreground"
            initial={false}
            animate={recording ? { width: 14, height: 14, borderRadius: 4 } : { width: 20, height: 20, borderRadius: 10 }}
            transition={spring}
          />
          <AnimatePresence initial={false}>
            {recording && (
              <motion.span
                dir="ltr"
                className="overflow-hidden whitespace-nowrap text-base font-semibold tabular-nums"
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: "auto" }}
                exit={{ opacity: 0, width: 0 }}
                transition={{ duration: 0.2 }}
              >
                {fmt(seconds)}
              </motion.span>
            )}
          </AnimatePresence>
        </motion.button>
      </div>

      <div aria-live="polite" className="h-5 text-xs text-muted-foreground">
        <AnimatePresence mode="wait">
          {recording ? (
            <motion.span key="rec" className="flex items-center gap-1.5" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <span className="size-1.5 rounded-full bg-destructive motion-safe:animate-pulse" /> Recording
            </motion.span>
          ) : saved !== null ? (
            <motion.span key={`s${saved}`} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              Take saved · <span dir="ltr" className="tabular-nums">{fmt(saved)}</span>
            </motion.span>
          ) : (
            <motion.span key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              Tap to record
            </motion.span>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

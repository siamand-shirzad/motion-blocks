// Voice note: a chat bubble holding a recorded message. Press play and the
// waveform fills bar by bar while the clock counts down; the bar under the
// playhead lifts a little so you can see where you are. Drag or click the
// waveform to seek, and tap the speed pill to cycle 1×, 1.5× and 2×. The
// waveform is a keyboard slider (arrows, Home, End). Playback is simulated;
// the waveform stays left-to-right in RTL, like any timeline.

import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Pause, Play } from "lucide-react";

import { cn } from "@/lib/cn";

export type VoiceNoteProps = {
  /** Length of the note in seconds. */
  duration?: number;
  /** Number of bars in the waveform. */
  bars?: number;
  /** Corner radius of the bubble in px. */
  corner?: number;
  sender?: string;
  sentAt?: string;
  /** Seed for the waveform shape, so each note looks different. */
  seed?: number;
  className?: string;
};

const SPEEDS = [1, 1.5, 2];
const fmt = (s: number) => {
  const t = Math.max(0, Math.ceil(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
};

/** A cheap, repeatable "speech-like" waveform: syllable bumps over noise. */
function makeWave(count: number, seed: number) {
  let x = seed * 9301 + 49297;
  const rand = () => ((x = (x * 9301 + 49297) % 233280) / 233280);
  return Array.from({ length: count }, (_, i) => {
    const syllable = Math.abs(Math.sin(i * 0.55 + seed)) * 0.6;
    return Math.max(0.14, Math.min(1, 0.2 + syllable + rand() * 0.35));
  });
}

export function VoiceNote({ duration = 23, bars = 36, corner = 20, sender = "Maya", sentAt = "9:41 AM", seed = 3, className }: VoiceNoteProps) {
  const wave = useMemo(() => makeWave(bars, seed), [bars, seed]);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [speed, setSpeed] = useState(0);
  const rate = SPEEDS[speed];

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const dt = ((now - last) / 1000) * rate;
      last = now;
      setTime((t) => Math.min(duration, t + dt));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, rate, duration]);
  useEffect(() => {
    if (time >= duration && playing) {
      setPlaying(false);
      setTime(0);
    }
  }, [time, duration, playing]);

  const progress = time / duration;
  const head = Math.floor(progress * bars);

  const seeking = useRef(false);
  const seek = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setTime(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * duration);
  };

  return (
    <div className={cn("flex w-72 flex-col gap-1", className)}>
      <span className="ps-3 text-xs font-medium text-muted-foreground">{sender}</span>
      <div className="flex items-center gap-2.5 border bg-card p-2 pe-3 shadow-card" style={{ borderRadius: corner, borderEndStartRadius: 6 }}>
        <motion.button
          type="button"
          aria-label={playing ? "Pause voice message" : "Play voice message"}
          onClick={() => setPlaying((p) => !p)}
          whileTap={{ scale: 0.88 }}
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span key={playing ? "p" : "s"} initial={{ scale: 0, rotate: -60 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0, rotate: 60 }} transition={{ type: "spring", stiffness: 500, damping: 28 }}>
              {playing ? <Pause className="size-4 fill-current" /> : <Play className="size-4 translate-x-px fill-current" />}
            </motion.span>
          </AnimatePresence>
        </motion.button>

        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div
            role="slider"
            tabIndex={0}
            dir="ltr"
            aria-label="Voice message position"
            aria-valuemin={0}
            aria-valuemax={Math.round(duration)}
            aria-valuenow={Math.round(time)}
            aria-valuetext={`${fmt(time)} of ${fmt(duration)}`}
            className="flex h-8 cursor-pointer touch-none items-center gap-[2px] rounded-md focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            onPointerDown={(e) => {
              seeking.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              seek(e);
            }}
            onPointerMove={(e) => seeking.current && seek(e)}
            onPointerUp={() => (seeking.current = false)}
            onPointerCancel={() => (seeking.current = false)}
            onKeyDown={(e) => {
              const step = duration / 20;
              if (e.key === "ArrowRight" || e.key === "ArrowUp") setTime((t) => Math.min(duration, t + step));
              else if (e.key === "ArrowLeft" || e.key === "ArrowDown") setTime((t) => Math.max(0, t - step));
              else if (e.key === "Home") setTime(0);
              else if (e.key === "End") setTime(duration);
              else return;
              e.preventDefault();
            }}
          >
            {wave.map((h, i) => (
              <motion.span
                key={i}
                className={cn("flex-1 rounded-full transition-colors duration-150", i < head || (i === head && progress > 0) ? "bg-primary" : "bg-muted-foreground/30")}
                initial={false}
                animate={{ height: `${h * 100}%`, scaleY: playing && i === head ? 1.25 : 1 }}
                transition={{ type: "spring", stiffness: 500, damping: 20 }}
              />
            ))}
          </div>
          <div dir="ltr" className="flex items-center justify-between text-[11px] tabular-nums text-muted-foreground">
            <span>{fmt(time > 0 ? duration - time : duration)}</span>
            <span>{sentAt}</span>
          </div>
        </div>

        <button
          type="button"
          aria-label={`Playback speed ${rate}×`}
          onClick={() => setSpeed((s) => (s + 1) % SPEEDS.length)}
          className="relative flex h-10 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <span className="relative flex h-6 w-10 items-center justify-center overflow-hidden rounded-full bg-muted text-[11px] font-semibold tabular-nums">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span key={rate} initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -14, opacity: 0 }} transition={{ type: "spring", stiffness: 500, damping: 30 }}>
                {rate}×
              </motion.span>
            </AnimatePresence>
          </span>
        </button>
      </div>
    </div>
  );
}

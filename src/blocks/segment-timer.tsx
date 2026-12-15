// Segment timer: a kitchen-style countdown dial. Drag around the ring to set
// the time; segments light up clockwise from twelve o'clock and each one pops
// as you pass it. Press start and the segments go out one by one as time runs
// down; when it ends, the ring flashes. The ring is a keyboard slider (arrows
// a minute, Page keys five) and Start/Pause is a real <button>. A clock runs
// clockwise everywhere, so the dial does not mirror in RTL.

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { motion } from "motion/react";
import { Pause, Play, RotateCcw } from "lucide-react";

import { cn } from "@/lib/cn";

export type SegmentTimerProps = {
  /** Minutes the full ring stands for. */
  max?: number;
  defaultMinutes?: number;
  /** Number of segments around the ring. */
  segments?: number;
  /** How lively segments pop, 0 (none) to 100. */
  bounce?: number;
  /** Seconds per real second (speeds up the demo). */
  speed?: number;
  onDone?: () => void;
  className?: string;
};

const SIZE = 184;
const R = 80;

export function SegmentTimer({ max = 60, defaultMinutes = 25, segments = 60, bounce = 55, speed = 1, onDone, className }: SegmentTimerProps) {
  const [seconds, setSeconds] = useState(defaultMinutes * 60);
  const [running, setRunning] = useState(false);
  const [flash, setFlash] = useState(0);
  const dragging = useRef(false);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setSeconds((s) => Math.max(0, s - 1)), 1000 / speed);
    return () => window.clearInterval(id);
  }, [running, speed]);
  useEffect(() => {
    if (running && seconds === 0) {
      setRunning(false);
      setFlash((f) => f + 1);
      done.current?.();
    }
  }, [running, seconds]);

  const total = max * 60;
  const lit = Math.ceil((seconds / total) * segments - 1e-9);

  const setFromPointer = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const a = (Math.atan2(e.clientX - (r.left + r.width / 2), -(e.clientY - (r.top + r.height / 2))) * 180) / Math.PI;
    let minutes = Math.round((((a + 360) % 360) / 360) * max);
    // Don't wrap from full to empty (or back) across twelve o'clock.
    setSeconds((prev) => {
      const prevMin = prev / 60;
      if (prevMin > max * 0.75 && minutes < max * 0.25) minutes = max;
      else if (prevMin < max * 0.25 && minutes > max * 0.75) minutes = 0;
      return minutes * 60;
    });
  };

  const mm = Math.floor(seconds / 60);
  const ss = seconds % 60;
  const set = (m: number) => setSeconds(Math.max(0, Math.min(max, m)) * 60);

  return (
    <div className={cn("relative", className)} style={{ width: SIZE, height: SIZE }}>
      <div
        role="slider"
        tabIndex={0}
        aria-label="Timer length"
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={Math.round(seconds / 60)}
        aria-valuetext={`${mm} minutes ${ss ? `${ss} seconds` : ""}`.trim()}
        onPointerDown={(e) => {
          dragging.current = true;
          setRunning(false);
          e.currentTarget.setPointerCapture(e.pointerId);
          setFromPointer(e);
        }}
        onPointerMove={(e) => dragging.current && setFromPointer(e)}
        onPointerUp={() => (dragging.current = false)}
        onPointerCancel={() => (dragging.current = false)}
        onKeyDown={(e) => {
          const m = Math.round(seconds / 60);
          const map: Record<string, number> = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 5, PageDown: -5 };
          if (e.key in map) set(m + map[e.key]);
          else if (e.key === "Home") set(0);
          else if (e.key === "End") set(max);
          else return;
          e.preventDefault();
          setRunning(false);
        }}
        className="absolute inset-0 cursor-grab touch-none rounded-full active:cursor-grabbing focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <svg aria-hidden viewBox={`0 0 ${SIZE} ${SIZE}`} className="absolute inset-0">
          <motion.circle
            key={flash}
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={R + 8}
            fill="none"
            stroke="var(--success)"
            strokeWidth={3}
            initial={{ opacity: flash ? 1 : 0 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 1.4, ease: "easeOut" }}
          />
          {Array.from({ length: segments }, (_, i) => {
            const on = i < lit;
            const len = Math.min(16, Math.max(6, 600 / segments));
            const w = Math.max(2.5, Math.min(7, ((2 * Math.PI * R) / segments) * 0.55));
            return (
              <g key={i} transform={`rotate(${(i / segments) * 360} ${SIZE / 2} ${SIZE / 2})`}>
                <motion.rect
                  x={SIZE / 2 - w / 2}
                  y={SIZE / 2 - R - len / 2}
                  width={w}
                  height={len}
                  rx={w / 2}
                  style={{ originX: "50%", originY: "50%" }}
                  initial={false}
                  animate={{ fill: on ? (running ? "var(--destructive)" : "var(--primary)") : "var(--muted)", scale: on ? 1 : 0.7 }}
                  transition={{ type: "spring", stiffness: 600, damping: 30 - bounce * 0.22 }}
                />
              </g>
            );
          })}
        </svg>
      </div>

      {/* The centre sits beside the slider (not inside it) so its button stays reachable. */}
      <div className="absolute inset-[30px] flex flex-col items-center justify-center gap-1.5 rounded-full bg-card shadow-card">
        <span dir="ltr" className="text-[28px] font-semibold leading-none tabular-nums tracking-tight">
          {mm}:{String(ss).padStart(2, "0")}
        </span>
        <motion.button
          type="button"
          aria-label={running ? "Pause timer" : seconds === 0 ? "Reset timer" : "Start timer"}
          whileTap={{ scale: 0.88 }}
          onClick={() => {
            if (seconds === 0) set(Math.round(defaultMinutes));
            else setRunning(!running);
          }}
          className={cn(
            "flex h-10 w-14 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
            running ? "bg-muted" : "bg-primary text-primary-foreground",
          )}
        >
          {running ? <Pause className="size-4 fill-current" /> : seconds === 0 ? <RotateCcw className="size-4" /> : <Play className="size-4 translate-x-px fill-current" />}
        </motion.button>
      </div>
    </div>
  );
}

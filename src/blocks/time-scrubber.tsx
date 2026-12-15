// Time scrubber: a time-of-day picker made from a ruler that slides under a
// fixed needle. Drag or flick the ruler and it glides with momentum, then
// settles exactly on the nearest `snap` step. The readout above follows live.
// The ruler is one element with a repeating-gradient tick pattern, so it stays
// cheap at any length. It is a keyboard slider: arrows move one step, Page
// keys an hour, Home/End the ends of the day. A clock dial reads left to
// right, so the ruler stays LTR in RTL layouts.

import { useEffect, useRef, useState } from "react";
import { animate, motion, useMotionValue, useMotionValueEvent } from "motion/react";

import { cn } from "@/lib/cn";

export type TimeScrubberProps = {
  /** Minutes after midnight. */
  defaultValue?: number;
  onChange?: (minutes: number) => void;
  /** Step the ruler settles on, in minutes. */
  snap?: number;
  /** Space between 5-minute ticks, in px. */
  spacing?: number;
  /** How far a flick carries, 0 (none) to 100. */
  momentum?: number;
  label?: string;
  className?: string;
};

const DAY = 24 * 60;

function format(min: number) {
  const m = ((Math.round(min) % DAY) + DAY) % DAY;
  const h = Math.floor(m / 60);
  return { time: `${h % 12 === 0 ? 12 : h % 12}:${String(m % 60).padStart(2, "0")}`, ampm: h < 12 ? "AM" : "PM" };
}

export function TimeScrubber({ defaultValue = 14 * 60 + 30, onChange, snap = 5, spacing = 12, momentum = 55, label = "Reminder time", className }: TimeScrubberProps) {
  const ppm = spacing / 5; // px per minute
  const x = useMotionValue(-defaultValue * ppm);
  const [minutes, setMinutes] = useState(defaultValue);
  const changed = useRef(onChange);
  changed.current = onChange;

  useMotionValueEvent(x, "change", (v) => {
    const m = Math.max(0, Math.min(DAY, Math.round(-v / ppm)));
    setMinutes((prev) => (prev === m ? prev : m));
  });
  useEffect(() => {
    changed.current?.(minutes);
  }, [minutes]);

  // Keep the needle on the same time when the spacing changes.
  const lastPpm = useRef(ppm);
  useEffect(() => {
    if (lastPpm.current !== ppm) x.set((x.get() / lastPpm.current) * ppm);
    lastPpm.current = ppm;
  }, [ppm, x]);

  // Where a keyboard-started glide is heading, so held keys keep stepping from it.
  const heading = useRef<number | null>(null);
  const settle = (m: number) => {
    const target = Math.max(0, Math.min(DAY, Math.round(m / snap) * snap));
    heading.current = target;
    animate(x, -target * ppm, { type: "spring", stiffness: 400, damping: 40 }).then(() => {
      if (heading.current === target) heading.current = null;
    });
  };

  const { time, ampm } = format(minutes);
  const width = DAY * ppm;

  return (
    <div className={cn("flex w-72 flex-col items-center gap-3 rounded-2xl border bg-card py-4 shadow-card", className)}>
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      <div dir="ltr" className="flex items-baseline gap-1.5" aria-hidden>
        <span className="text-4xl font-semibold tabular-nums tracking-tight">{time}</span>
        <span className="text-sm font-semibold text-muted-foreground">{ampm}</span>
      </div>

      <div
        role="slider"
        tabIndex={0}
        dir="ltr"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={DAY}
        aria-valuenow={minutes}
        aria-valuetext={`${time} ${ampm}`}
        onKeyDown={(e) => {
          const map: Record<string, number> = { ArrowRight: snap, ArrowUp: snap, ArrowLeft: -snap, ArrowDown: -snap, PageUp: 60, PageDown: -60 };
          if (e.key in map) settle((heading.current ?? minutes) + map[e.key]);
          else if (e.key === "Home") settle(0);
          else if (e.key === "End") settle(DAY);
          else return;
          e.preventDefault();
        }}
        className="relative h-16 w-full cursor-grab touch-pan-y overflow-hidden active:cursor-grabbing focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50"
      >
        <div className="absolute inset-0" style={{ maskImage: "linear-gradient(90deg, transparent, black 22%, black 78%, transparent)" }}>
        <motion.div
          className="absolute inset-y-0 left-1/2"
          style={{ x, width }}
          drag="x"
          onDragStart={() => (heading.current = null)}
          dragConstraints={{ left: -width, right: 0 }}
          dragElastic={0.12}
          dragTransition={{
            power: 0.15 + (momentum / 100) * 0.6,
            timeConstant: 260,
            modifyTarget: (target) => Math.round(target / (snap * ppm)) * snap * ppm,
            bounceStiffness: 400,
            bounceDamping: 32,
          }}
        >
          {/* Minor ticks every 5 minutes, taller ones every 15. */}
          <div
            className="absolute inset-x-0 top-2 h-3 text-muted-foreground/45"
            style={{ backgroundImage: `repeating-linear-gradient(90deg, currentColor 0 1px, transparent 1px ${spacing}px)` }}
          />
          <div
            className="absolute inset-x-0 top-2 h-5 text-muted-foreground/70"
            style={{ backgroundImage: `repeating-linear-gradient(90deg, currentColor 0 1.5px, transparent 1.5px ${spacing * 3}px)` }}
          />
          {Array.from({ length: 25 }, (_, h) => (
            <div key={h} className="absolute top-2 flex -translate-x-1/2 flex-col items-center" style={{ left: h * 60 * ppm + 1 }}>
              <span className="h-7 w-[2px] rounded-full bg-foreground/80" />
              <span className="mt-1 text-[11px] font-medium tabular-nums text-muted-foreground">
                {h % 12 === 0 ? 12 : h % 12}
                {h % 24 === 0 ? "a" : h === 12 ? "p" : ""}
              </span>
            </div>
          ))}
        </motion.div>
        </div>
        {/* The needle. */}
        <div aria-hidden className="pointer-events-none absolute inset-y-0 left-1/2 flex -translate-x-1/2 flex-col items-center">
          <span className="size-2 rotate-45 rounded-[2px] bg-primary" />
          <span className="-mt-1 h-10 w-[3px] rounded-full bg-primary" />
        </div>
      </div>
    </div>
  );
}

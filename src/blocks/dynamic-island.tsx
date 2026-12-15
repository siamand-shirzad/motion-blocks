// Dynamic island: a pill at the top of a phone screen that hosts a live
// activity. Compact, it shows the essentials on either side of the camera
// (a timer counting down, a ride arriving, a voice memo recording); press it
// and the pill swells into a rounded card with details and controls, its
// contents cross-fading with a soft blur. Press the island again or Escape to
// shrink it. The island is a button with aria-expanded; the controls in the
// expanded card are separate buttons.

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Car, Mic, Pause, Play, Square, Timer, X } from "lucide-react";

import { cn } from "@/lib/cn";

export type IslandActivity = "timer" | "ride" | "recording";

export type DynamicIslandProps = {
  activity?: IslandActivity;
  defaultExpanded?: boolean;
  /** Spring liveliness of the morph, 0 to 100. */
  bounce?: number;
  /** Corner radius of the expanded card in px. */
  corner?: number;
  /** Width of the expanded card in px. */
  expandedWidth?: number;
  className?: string;
};

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

function Bars({ live }: { live: boolean }) {
  return (
    <span className="flex h-4 items-center gap-[2px]" aria-hidden>
      {[0.5, 1, 0.7, 0.9, 0.4].map((h, i) => (
        <motion.span
          key={i}
          className="w-[3px] rounded-full bg-destructive"
          style={{ height: `${h * 100}%` }}
          animate={live ? { scaleY: [1, 0.35, 1] } : { scaleY: 0.4 }}
          transition={live ? { duration: 0.6 + i * 0.12, repeat: Infinity, ease: "easeInOut" } : { duration: 0.2 }}
        />
      ))}
    </span>
  );
}

export function DynamicIsland({ activity = "timer", defaultExpanded = false, bounce = 35, corner = 36, expandedWidth = 300, className }: DynamicIslandProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [seconds, setSeconds] = useState(299);
  const [running, setRunning] = useState(true);

  // The timer and the recording both tick once a second while running.
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSeconds((s) => (activity === "recording" ? s + 1 : s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, activity]);
  useEffect(() => {
    setSeconds(activity === "recording" ? 12 : 299);
    setRunning(true);
  }, [activity]);

  const spring = { type: "spring" as const, bounce: bounce / 200, visualDuration: 0.45 };
  const size = expanded ? { width: expandedWidth, height: 116, borderRadius: corner } : { width: 196, height: 36, borderRadius: 18 };
  const fade = {
    initial: { opacity: 0, scale: 0.92, filter: "blur(6px)" },
    animate: { opacity: 1, scale: 1, filter: "blur(0px)", transition: { ...spring, delay: 0.05 } },
    exit: { opacity: 0, scale: 0.92, filter: "blur(6px)", transition: { duration: 0.14 } },
  };
  const ctl = "relative z-10 flex size-10 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/60";

  const summary =
    activity === "timer" ? `Pasta timer, ${fmt(seconds)} left` : activity === "ride" ? "Ride arriving in 3 minutes" : `Recording voice memo, ${fmt(seconds)}`;

  return (
    <motion.div
      initial={false}
      animate={size}
      transition={spring}
      onKeyDown={(e) => e.key === "Escape" && setExpanded(false)}
      className={cn("relative overflow-hidden bg-foreground text-background shadow-raised", className)}
    >
      <button
        type="button"
        aria-expanded={expanded}
        aria-label={`${summary}. ${expanded ? "Collapse" : "Expand"}`}
        onClick={() => setExpanded((x) => !x)}
        className="absolute inset-0 z-0 rounded-[inherit] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/60"
      />
      <AnimatePresence initial={false}>
        {!expanded ? (
          <motion.div key={`c-${activity}`} {...fade} className="pointer-events-none absolute inset-0 flex items-center justify-between px-3 text-xs font-semibold">
            {activity === "timer" && (
              <>
                <Timer className="size-4 text-warning" />
                <span dir="ltr" className="tabular-nums text-warning">{fmt(seconds)}</span>
              </>
            )}
            {activity === "ride" && (
              <>
                <Car className="size-4 text-success" />
                <span className="text-success">3 min</span>
              </>
            )}
            {activity === "recording" && (
              <>
                <span className="flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-destructive motion-safe:animate-pulse" />
                  <span dir="ltr" className="tabular-nums text-destructive">{fmt(seconds)}</span>
                </span>
                <Bars live={running} />
              </>
            )}
          </motion.div>
        ) : (
          <motion.div key={`e-${activity}`} {...fade} className="pointer-events-none absolute inset-0 flex items-center gap-3 px-5">
            {activity === "timer" && (
              <>
                <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-warning/20 text-warning">
                  <Timer className="size-6" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-xs text-background/60">Pasta</span>
                  <span dir="ltr" className="text-start text-3xl font-semibold tabular-nums text-warning">{fmt(seconds)}</span>
                </span>
                <button type="button" aria-label={running ? "Pause timer" : "Resume timer"} onClick={() => setRunning((r) => !r)} className={cn(ctl, "pointer-events-auto bg-warning/25 text-warning")}>
                  {running ? <Pause className="size-4" /> : <Play className="size-4" />}
                </button>
                <button type="button" aria-label="Cancel timer" onClick={() => setExpanded(false)} className={cn(ctl, "pointer-events-auto bg-background/15")}>
                  <X className="size-4" />
                </button>
              </>
            )}
            {activity === "ride" && (
              <span className="flex w-full flex-col gap-2.5">
                <span className="flex items-center gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-success/20 text-success">
                    <Car className="size-5" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-semibold">Sam is 3 min away</span>
                    <span className="truncate text-xs text-background/60">Grey Prius · 7XKD392</span>
                  </span>
                </span>
                <span className="relative h-1.5 overflow-hidden rounded-full bg-background/15">
                  <motion.span className="absolute inset-y-0 start-0 rounded-full bg-success" initial={{ width: "40%" }} animate={{ width: "72%" }} transition={{ duration: 1.2, ease: "easeOut" }} />
                </span>
              </span>
            )}
            {activity === "recording" && (
              <>
                <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-destructive/20 text-destructive">
                  <Mic className="size-6" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="text-xs text-background/60">Voice memo</span>
                  <span className="flex items-center gap-2">
                    <span dir="ltr" className="text-2xl font-semibold tabular-nums">{fmt(seconds)}</span>
                    <Bars live={running} />
                  </span>
                </span>
                <button type="button" aria-label={running ? "Stop recording" : "Resume recording"} onClick={() => setRunning((r) => !r)} className={cn(ctl, "pointer-events-auto bg-destructive text-background")}>
                  {running ? <Square className="size-3.5 fill-current" /> : <Mic className="size-4" />}
                </button>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

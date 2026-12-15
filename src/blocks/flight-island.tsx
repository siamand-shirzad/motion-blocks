// Flight island: a live-activity pill for a flight in the air. Compact, it
// shows the destination and time left; press it and it swells into a boarding
// pass card where a plane glides along a dashed arc between the two airports,
// with departure and arrival times, gate and status. The plane creeps forward
// while you watch. The route row stays dir="ltr" like a timeline. The island
// is a button with aria-expanded; Escape collapses it.

import { useEffect, useId, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Plane } from "lucide-react";

import { cn } from "@/lib/cn";

export type Flight = { number: string; from: string; to: string; departs: string; arrives: string; gate: string; status: string; minutesTotal: number };

export type FlightIslandProps = {
  flight?: Flight;
  /** How far along the flight is, 0 to 100. */
  progress?: number;
  defaultExpanded?: boolean;
  /** Spring liveliness of the morph, 0 to 100. */
  bounce?: number;
  /** Corner radius of the expanded card in px. */
  corner?: number;
  className?: string;
};

const DEFAULT_FLIGHT: Flight = { number: "UA 1532", from: "SFO", to: "JFK", departs: "9:40", arrives: "18:05", gate: "B22", status: "On time", minutesTotal: 325 };

// The arc the plane flies along, in a 240 × 60 box.
const ARC = "M 12 50 Q 120 -14 228 50";
function arcPoint(t: number) {
  const x = (1 - t) ** 2 * 12 + 2 * (1 - t) * t * 120 + t ** 2 * 228;
  const y = (1 - t) ** 2 * 50 + 2 * (1 - t) * t * -14 + t ** 2 * 50;
  const dx = 2 * (1 - t) * (120 - 12) + 2 * t * (228 - 120);
  const dy = 2 * (1 - t) * (-14 - 50) + 2 * t * (50 + 14);
  return { x, y, angle: (Math.atan2(dy, dx) * 180) / Math.PI };
}

export function FlightIsland({ flight = DEFAULT_FLIGHT, progress = 58, defaultExpanded = false, bounce = 30, corner = 34, className }: FlightIslandProps) {
  const clip = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [p, setP] = useState(progress / 100);
  useEffect(() => setP(progress / 100), [progress]);
  // The flight moves on a little every couple of seconds.
  useEffect(() => {
    const id = window.setInterval(() => setP((v) => Math.min(1, v + 0.004)), 2000);
    return () => window.clearInterval(id);
  }, []);

  const left = Math.max(0, Math.round(flight.minutesTotal * (1 - p)));
  const leftText = `${Math.floor(left / 60)}h ${String(left % 60).padStart(2, "0")}m`;
  const spring = { type: "spring" as const, bounce: bounce / 200, visualDuration: 0.45 };
  const fade = {
    initial: { opacity: 0, scale: 0.92, filter: "blur(6px)" },
    animate: { opacity: 1, scale: 1, filter: "blur(0px)", transition: { ...spring, delay: 0.05 } },
    exit: { opacity: 0, scale: 0.92, filter: "blur(6px)", transition: { duration: 0.14 } },
  };
  const pt = arcPoint(p);

  return (
    <motion.div
      initial={false}
      animate={expanded ? { width: 316, height: 150, borderRadius: corner } : { width: 200, height: 36, borderRadius: 18 }}
      transition={spring}
      onKeyDown={(e) => e.key === "Escape" && setExpanded(false)}
      className={cn("relative overflow-hidden bg-foreground text-background shadow-raised", className)}
    >
      <button
        type="button"
        aria-expanded={expanded}
        aria-label={`Flight ${flight.number} to ${flight.to}, ${leftText} left. ${expanded ? "Collapse" : "Expand"}`}
        onClick={() => setExpanded((x) => !x)}
        className="absolute inset-0 rounded-[inherit] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/60"
      />
      <AnimatePresence initial={false}>
        {!expanded ? (
          <motion.div key="c" {...fade} className="pointer-events-none absolute inset-0 flex items-center justify-between px-3 text-xs font-semibold" dir="ltr">
            <span className="flex items-center gap-1.5 text-chart-1">
              <Plane className="size-4" />
              {flight.to}
            </span>
            <span className="tabular-nums text-chart-1">{leftText}</span>
          </motion.div>
        ) : (
          <motion.div key="e" {...fade} className="pointer-events-none absolute inset-0 flex flex-col gap-1 px-5 py-3.5">
            <div className="flex items-center justify-between text-[11px] text-background/60">
              <span className="font-semibold text-background">{flight.number}</span>
              <span>
                Gate {flight.gate} · <span className="text-success">{flight.status}</span>
              </span>
            </div>
            <div dir="ltr" className="flex items-end justify-between gap-2">
              <span className="flex flex-col">
                <span className="text-2xl font-semibold leading-none">{flight.from}</span>
                <span className="mt-1 text-[11px] tabular-nums text-background/60">{flight.departs}</span>
              </span>
              <svg viewBox="0 0 240 60" className="h-12 min-w-0 flex-1 overflow-visible" aria-hidden>
                <defs>
                  <clipPath id={clip}>
                    <rect x="0" y="-20" width={pt.x} height="90" />
                  </clipPath>
                </defs>
                <path d={ARC} fill="none" strokeDasharray="3 5" strokeLinecap="round" style={{ stroke: "color-mix(in oklch, var(--background) 30%, transparent)", strokeWidth: 2 }} />
                <path d={ARC} fill="none" clipPath={`url(#${clip})`} strokeLinecap="round" style={{ stroke: "var(--chart-1)", strokeWidth: 2.5 }} />
                <circle cx="12" cy="50" r="3.5" style={{ fill: "var(--chart-1)" }} />
                <circle cx="228" cy="50" r="3.5" style={{ fill: "none", stroke: "color-mix(in oklch, var(--background) 50%, transparent)", strokeWidth: 1.5 }} />
                <motion.g initial={false} animate={{ x: pt.x, y: pt.y, rotate: pt.angle + 45 }} transition={{ type: "spring", bounce: 0, visualDuration: 0.8 }}>
                  <g transform="translate(-10 -10)">
                    <Plane width={20} height={20} style={{ color: "var(--chart-1)" }} fill="currentColor" strokeWidth={1.5} />
                  </g>
                </motion.g>
              </svg>
              <span className="flex flex-col items-end">
                <span className="text-2xl font-semibold leading-none">{flight.to}</span>
                <span className="mt-1 text-[11px] tabular-nums text-background/60">{flight.arrives}</span>
              </span>
            </div>
            <div className="mt-auto flex items-center justify-between text-[11px] text-background/60">
              <span>In the air</span>
              <span dir="ltr" className="font-medium tabular-nums text-background">{leftText} left</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

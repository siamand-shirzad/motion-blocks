// Spring detent: an iOS-style snapping sheet inside a phone card with three
// physical stops (Peek, Half, Full), velocity-aware drag release, rubber-band
// resistance past the limits, and direct detent buttons.
//
// Accessibility: real buttons for each detent stop with aria-pressed, keyboard
// arrow support on the grabber, polite live region, and reduced-motion snaps.

import { useRef, useState } from "react";
import { animate, motion, useMotionValue, useReducedMotion } from "motion/react";
import { MapPin, Navigation } from "lucide-react";

import { cn } from "@/lib/cn";

export type SpringDetentProps = {
  /** Spring stiffness from 0 (soft) to 100 (snappy). */
  stiffness?: number;
  className?: string;
};

type Detent = { id: "peek" | "half" | "full"; label: string; y: number };

const DETENTS: Detent[] = [
  { id: "full", label: "Full", y: 54 },
  { id: "half", label: "Half", y: 176 },
  { id: "peek", label: "Peek", y: 276 },
];

const STOPS = [
  { name: "Harbor Depot", eta: "6 min · 2.1 km", status: "Open until 18:00" },
  { name: "North Yard", eta: "14 min · 5.4 km", status: "Loading bay 2 free" },
  { name: "Linden Site", eta: "22 min · 8.9 km", status: "Gate code 4418" },
];

export function SpringDetent({ stiffness = 62, className }: SpringDetentProps) {
  const reduced = useReducedMotion();
  const [active, setActive] = useState<Detent["id"]>("half");
  const y = useMotionValue(176);
  const flight = useRef<ReturnType<typeof animate> | null>(null);
  const dragStart = useRef<{ py: number; y0: number } | null>(null);

  const springCfg = {
    type: "spring" as const,
    stiffness: 260 + stiffness * 3.4,
    damping: 30,
  };

  const snapTo = (detent: Detent, velocity = 0) => {
    setActive(detent.id);
    flight.current?.stop();
    if (reduced) {
      y.set(detent.y);
      return;
    }
    flight.current = animate(y, detent.y, { ...springCfg, velocity });
  };

  const rubber = (raw: number) => {
    const min = DETENTS[0]!.y;
    const max = DETENTS[DETENTS.length - 1]!.y;
    if (raw < min) return min - (min - raw) * 0.25;
    if (raw > max) return max + (raw - max) * 0.25;
    return raw;
  };

  return (
    <div className={cn("relative h-[23rem] w-[17.5rem] overflow-hidden rounded-[2rem] border bg-muted/50 shadow-raised select-none", className)}>
      <div className="flex items-center justify-between px-4 pt-3.5 text-[11px] font-medium text-muted-foreground">
        <span className="inline-flex items-center gap-1 text-foreground">
          <Navigation className="size-3.5 text-primary" />
          Route stops
        </span>
        <div className="flex items-center gap-1 rounded-full border bg-card/85 p-0.5 backdrop-blur-sm">
          {DETENTS.slice().reverse().map((d) => {
            const on = active === d.id;
            return (
              <button
                key={d.id}
                type="button"
                aria-pressed={on}
                onClick={() => snapTo(d)}
                className={cn(
                  "rounded-full px-2 py-0.5 text-[10px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  on ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {d.label}
              </button>
            );
          })}
        </div>
      </div>

      <div aria-hidden className="pointer-events-none relative mx-4 mt-4 h-36 rounded-2xl border border-dashed border-border/80 bg-background/60">
        <div className="absolute start-8 top-6 flex size-7 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-card">
          <MapPin className="size-3.5" />
        </div>
        <div className="absolute end-10 top-16 size-3 rounded-full bg-primary/50 ring-4 ring-primary/15" />
      </div>

      <motion.div
        style={{ y }}
        className="absolute inset-x-0 top-0 bottom-[-6rem] rounded-t-[1.75rem] border-t bg-card px-4 pt-2.5 shadow-raised"
      >
        <div
          role="slider"
          tabIndex={0}
          aria-label="Sheet height detent"
          aria-valuemin={0}
          aria-valuemax={2}
          aria-valuenow={active === "peek" ? 0 : active === "half" ? 1 : 2}
          aria-valuetext={active}
          onKeyDown={(e) => {
            const idx = DETENTS.findIndex((d) => d.id === active);
            if (e.key === "ArrowUp" && idx > 0) {
              e.preventDefault();
              snapTo(DETENTS[idx - 1]!);
            } else if (e.key === "ArrowDown" && idx < DETENTS.length - 1) {
              e.preventDefault();
              snapTo(DETENTS[idx + 1]!);
            }
          }}
          onPointerDown={(e) => {
            flight.current?.stop();
            e.currentTarget.setPointerCapture(e.pointerId);
            dragStart.current = { py: e.clientY, y0: y.get() };
          }}
          onPointerMove={(e) => {
            if (!dragStart.current) return;
            y.set(rubber(dragStart.current.y0 + (e.clientY - dragStart.current.py)));
          }}
          onPointerUp={(e) => {
            if (!dragStart.current) return;
            const dy = e.clientY - dragStart.current.py;
            dragStart.current = null;
            const projected = y.get() + dy * 0.25;
            const nearest = DETENTS.reduce((best, d) =>
              Math.abs(d.y - projected) < Math.abs(best.y - projected) ? d : best,
            );
            snapTo(nearest);
          }}
          className="mx-auto mb-3 flex w-full cursor-grab flex-col items-center py-1 touch-none active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
        >
          <span className="h-1 w-10 rounded-full bg-muted-foreground/35" />
          <span className="mt-1.5 text-[11px] font-medium text-muted-foreground">Drag to snap · {active}</span>
        </div>

        <ul className="space-y-2">
          {STOPS.map((stop) => (
            <li key={stop.name} className="rounded-xl border bg-background px-3 py-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-foreground">{stop.name}</span>
                <span className="text-[11px] text-muted-foreground tabular-nums">{stop.eta}</span>
              </div>
              <p className="mt-0.5 text-[11px] text-muted-foreground">{stop.status}</p>
            </li>
          ))}
        </ul>
      </motion.div>

      <p role="status" aria-live="polite" className="sr-only">Sheet snapped to {active}</p>
    </div>
  );
}

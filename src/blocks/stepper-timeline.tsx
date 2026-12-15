// Timeline stepper: a scroll-linked timeline inside its own scroll box. A
// "reading line" sits a set distance down the box; as you scroll, the rail
// fills down to that line and each step lights up the moment the fill
// reaches its dot (the dot pops, the card sharpens and slides into place).
// A small header counts the steps passed.
// The scroll box is a focusable, labelled region, so the keyboard scrolls it
// as usual; lit steps carry aria-current on the latest one. It uses the
// box's own scroll position, never the page's, and logical spacing for RTL.

import { useLayoutEffect, useRef, useState } from "react";
import { motion, useMotionValue, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform } from "motion/react";

import { cn } from "@/lib/cn";

export type TimelineStep = { time: string; title: string; body: string };

export type StepperTimelineProps = {
  steps?: TimelineStep[];
  /** Where the reading line sits, as a percentage of the box height. */
  anchor?: number;
  /** Height of the scroll box in px. */
  height?: number;
  /** How lively a dot pops when it lights, 0 (none) to 100. */
  bounce?: number;
  label?: string;
  className?: string;
};

const DEFAULT_STEPS: TimelineStep[] = [
  { time: "Mon 09:12", title: "Order placed", body: "We've got your order for the Aeron desk lamp." },
  { time: "Mon 14:40", title: "Payment confirmed", body: "Visa ending 4242 was charged $129.00." },
  { time: "Tue 08:05", title: "Packed", body: "Boxed at the Leeds warehouse, 1.8 kg." },
  { time: "Tue 17:30", title: "Shipped", body: "Handed to Parcelline, tracking PL-88214." },
  { time: "Wed 06:50", title: "At local depot", body: "Arrived in Manchester and sorted for delivery." },
  { time: "Wed 09:20", title: "Out for delivery", body: "Your driver Sam has 11 stops before you." },
  { time: "Wed 11:02", title: "Delivered", body: "Left with a neighbour at number 14." },
];

export function StepperTimeline({ steps = DEFAULT_STEPS, anchor = 45, height = 240, bounce = 50, label = "Delivery timeline", className }: StepperTimelineProps) {
  const box = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  const dots = useRef<(HTMLSpanElement | null)[]>([]);
  const reduced = useReducedMotion();
  const { scrollY } = useScroll({ container: box });

  // Geometry, measured once laid out and whenever the box resizes.
  const geo = useRef({ railTop: 0, railHeight: 1, dotTops: [] as number[] });
  const fill = useMotionValue(0);
  const smooth = useSpring(fill, { stiffness: 420, damping: 44 });
  const fillHeight = reduced ? fill : smooth;
  const [lit, setLit] = useState(-1);

  const update = (y: number) => {
    const el = box.current;
    if (!el) return;
    const g = geo.current;
    const line = y + el.clientHeight * (anchor / 100) - g.railTop;
    fill.set(Math.max(0, Math.min(g.railHeight, line)));
    let n = -1;
    g.dotTops.forEach((top, i) => {
      if (line >= top) n = i;
    });
    setLit(n);
  };
  useMotionValueEvent(scrollY, "change", update);

  useLayoutEffect(() => {
    const measure = () => {
      const r = rail.current;
      if (!r) return;
      geo.current = {
        railTop: r.offsetTop,
        railHeight: r.offsetHeight,
        dotTops: dots.current.map((d) => (d ? d.offsetTop + d.offsetHeight / 2 : Infinity)),
      };
      update(box.current?.scrollTop ?? 0);
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (box.current) ro.observe(box.current);
    return () => ro.disconnect();
    // update reads the latest anchor through this effect's dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anchor, steps.length, height]);

  const pop = reduced ? { duration: 0 } : { type: "spring" as const, stiffness: 500, damping: 30 - bounce * 0.2 };
  const passed = lit + 1;
  // The visible fill starts 12px down the rail, where the first dot sits.
  const fillPx = useTransform(fillHeight, (v) => Math.max(0, v - 12));

  return (
    <div className={cn("flex w-80 flex-col overflow-hidden rounded-2xl border bg-card shadow-card", className)}>
      <div className="flex items-center justify-between border-b px-4 py-2.5">
        <span className="text-sm font-semibold">Tracking</span>
        <span className="text-xs text-muted-foreground tabular-nums" aria-live="polite">
          {passed} of {steps.length} steps
        </span>
      </div>
      <div className="relative">
        <div
          ref={box}
          role="region"
          aria-label={label}
          tabIndex={0}
          className="relative overflow-y-auto overscroll-contain px-4 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50"
          style={{ height }}
        >
          {/* Space so the first and last steps can reach the reading line. */}
          <div style={{ height: Math.max(0, height * (anchor / 100) - 20) }} aria-hidden />
          <div ref={rail} className="relative">
            <span aria-hidden className="absolute start-[11px] top-3 bottom-3 w-0.5 rounded-full bg-border" />
            <motion.span aria-hidden className="absolute start-[11px] top-3 w-0.5 origin-top rounded-full bg-primary" style={{ height: fillPx, maxHeight: "calc(100% - 24px)" }} />
            <ol className="relative flex flex-col gap-4">
              {steps.map((s, i) => {
                const on = i <= lit;
                return (
                  <li key={s.title} aria-current={i === lit ? "step" : undefined} className="grid grid-cols-[1.5rem_1fr] gap-3">
                    <span
                      ref={(el) => {
                        dots.current[i] = el;
                      }}
                      className="relative mt-1 flex size-6 items-center justify-center"
                    >
                      <motion.span
                        className={cn("size-3 rounded-full border-2", on ? "border-primary bg-primary" : "border-border bg-card")}
                        initial={false}
                        animate={{ scale: on ? [1, 1.5, 1] : 1 }}
                        transition={on ? { duration: reduced ? 0 : 0.4 } : pop}
                      />
                      {i === lit && !reduced && (
                        <motion.span
                          aria-hidden
                          className="absolute inset-0 rounded-full bg-primary/25"
                          initial={{ scale: 0.4, opacity: 1 }}
                          animate={{ scale: 1.4, opacity: 0 }}
                          transition={{ duration: 0.7 }}
                        />
                      )}
                    </span>
                    <motion.div
                      initial={false}
                      animate={{ opacity: on ? 1 : 0.45, y: on ? 0 : 4, filter: on ? "blur(0px)" : "blur(0.6px)" }}
                      transition={pop}
                    >
                      <p className="text-[11px] font-medium text-muted-foreground tabular-nums">{s.time}</p>
                      <p className={cn("text-sm font-semibold", on && i === lit && "text-primary")}>{s.title}</p>
                      <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{s.body}</p>
                    </motion.div>
                  </li>
                );
              })}
            </ol>
          </div>
          <div style={{ height: Math.max(0, height * (1 - anchor / 100) - 20) }} aria-hidden />
        </div>
        {/* Reading line marker and edge fades. */}
        <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-6 bg-linear-to-b from-card to-transparent" />
        <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-6 bg-linear-to-t from-card to-transparent" />
        <span aria-hidden className="pointer-events-none absolute end-2 h-px w-3 bg-primary/50" style={{ top: `${anchor}%` }} />
      </div>
    </div>
  );
}

// Image compare: a before/after slider. Two versions of a picture are stacked
// and a divider reveals one over the other; drag the handle, or press anywhere
// on the picture and the divider springs to your finger and follows it. The
// handle is a real slider (role="slider"): arrow keys step 2%, Page keys 10%,
// Home and End jump to the ends. "Before" sits on the inline-start side, so it
// is on the right in RTL; a vertical mode puts "Before" on top. The default
// picture is drawn with SVG: an original and a colour-graded copy.

import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { animate, motion, useMotionTemplate, useMotionValue, useTransform } from "motion/react";
import { ChevronsLeftRight } from "lucide-react";

import { cn } from "@/lib/cn";

export type ImageCompareProps = {
  before?: ReactNode;
  after?: ReactNode;
  beforeLabel?: string;
  afterLabel?: string;
  /** Starting divider position, 0 to 100 (%). */
  defaultPosition?: number;
  orientation?: "horizontal" | "vertical";
  /** How lively the divider springs to a press, 0 to 100. */
  bounce?: number;
  showLabels?: boolean;
  className?: string;
};

function Scene({ graded }: { graded?: boolean }) {
  return (
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" className="size-full" style={{ filter: graded ? "saturate(1.3) contrast(1.05)" : "grayscale(0.85) contrast(0.82) brightness(1.08)" }} aria-hidden>
      <defs>
        <linearGradient id={graded ? "ic-sky-a" : "ic-sky-b"} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--chart-1)" />
          <stop offset="0.65" stopColor="var(--chart-4)" />
          <stop offset="1" stopColor="var(--chart-3)" />
        </linearGradient>
      </defs>
      <rect width="320" height="200" fill={`url(#${graded ? "ic-sky-a" : "ic-sky-b"})`} />
      <circle cx="214" cy="92" r="26" fill="var(--warning)" opacity="0.95" />
      <path d="M0 132 L52 82 L92 116 L146 60 L204 124 L250 90 L320 134 L320 200 L0 200 Z" fill="color-mix(in oklch, var(--chart-1) 55%, var(--foreground))" />
      <path d="M0 148 L70 112 L120 140 L176 104 L236 146 L290 120 L320 138 L320 200 L0 200 Z" fill="color-mix(in oklch, var(--chart-2) 45%, var(--foreground))" />
      <rect y="156" width="320" height="44" fill="color-mix(in oklch, var(--chart-2) 70%, var(--chart-1))" />
      <path d="M0 160 H320" stroke="oklch(1 0 0 / 0.5)" strokeWidth="1" />
      <ellipse cx="214" cy="172" rx="34" ry="3" fill="var(--warning)" opacity="0.6" />
      <ellipse cx="214" cy="182" rx="20" ry="2" fill="var(--warning)" opacity="0.4" />
      {[28, 46, 270, 292].map((x, i) => (
        <path key={x} d={`M${x} ${158} l9 -${30 + (i % 2) * 8} l9 ${30 + (i % 2) * 8} Z`} fill="color-mix(in oklch, var(--success) 40%, var(--foreground))" />
      ))}
    </svg>
  );
}

export function ImageCompare({
  before = <Scene />,
  after = <Scene graded />,
  beforeLabel = "Original",
  afterLabel = "Graded",
  defaultPosition = 50,
  orientation = "horizontal",
  bounce = 30,
  showLabels = true,
  className,
}: ImageCompareProps) {
  const root = useRef<HTMLDivElement>(null);
  const [rtl, setRtl] = useState(false);
  useLayoutEffect(() => {
    if (root.current) setRtl(getComputedStyle(root.current).direction === "rtl");
  }, []);
  const vertical = orientation === "vertical";

  // pos: share of the picture showing "before", measured from the inline start (or the top).
  const pos = useMotionValue(defaultPosition);
  const [now, setNow] = useState(defaultPosition);
  const clamp = (v: number) => Math.min(100, Math.max(0, v));
  const pct = useTransform(pos, (v) => `${v}%`);
  // Clip the "after" layer so only the part past the divider shows.
  const clipTop = useMotionTemplate`inset(${pct} 0 0 0)`;
  const clipRight = useMotionTemplate`inset(0 ${pct} 0 0)`;
  const clipLeft = useMotionTemplate`inset(0 0 0 ${pct})`;
  const clip = vertical ? clipTop : rtl ? clipRight : clipLeft;

  const spring = { type: "spring" as const, stiffness: 420, damping: 34 - bounce * 0.22 };
  const go = (v: number, soft = true) => {
    const t = clamp(v);
    setNow(Math.round(t));
    if (soft) animate(pos, t, spring);
    else {
      pos.stop();
      pos.set(t);
    }
  };

  const at = (e: ReactPointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    if (vertical) return ((e.clientY - r.top) / r.height) * 100;
    const fromLeft = ((e.clientX - r.left) / r.width) * 100;
    return rtl ? 100 - fromLeft : fromLeft;
  };
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    go(at(e));
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    // Keep springing while the divider is still catching up with a press, then follow the finger directly.
    const target = at(e);
    go(target, Math.abs(target - pos.get()) > 4);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const fwd = vertical ? "ArrowDown" : rtl ? "ArrowLeft" : "ArrowRight";
    const back = vertical ? "ArrowUp" : rtl ? "ArrowRight" : "ArrowLeft";
    const d: Record<string, number> = { [fwd]: 2, [back]: -2, PageUp: 10, PageDown: -10 };
    if (!vertical) Object.assign(d, { ArrowUp: 2, ArrowDown: -2 });
    let next: number | null = null;
    if (e.key in d) next = pos.get() + d[e.key];
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = 100;
    if (next === null) return;
    e.preventDefault();
    go(next);
  };

  const chip = "pointer-events-none absolute rounded-full bg-background/75 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider backdrop-blur";
  return (
    <div
      ref={root}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      className={cn("relative h-48 w-80 max-w-full select-none overflow-hidden rounded-xl border bg-muted", vertical ? "cursor-ns-resize touch-pan-x" : "cursor-ew-resize touch-pan-y", className)}
    >
      <div className="absolute inset-0">{before}</div>
      <motion.div className="absolute inset-0" style={{ clipPath: clip }}>
        {after}
      </motion.div>

      {showLabels && (
        <>
          <span className={cn(chip, "start-2 top-2")}>{beforeLabel}</span>
          <span className={cn(chip, vertical ? "bottom-2 start-2" : "end-2 top-2")}>{afterLabel}</span>
        </>
      )}

      {/* Divider and handle */}
      <motion.div
        className={cn("pointer-events-none absolute", vertical ? "inset-x-0 h-0" : "inset-y-0 w-0")}
        style={vertical ? { top: pct } : { insetInlineStart: pct }}
      >
        <div className={cn("absolute bg-background shadow-[0_0_6px_oklch(0_0_0/0.35)]", vertical ? "inset-x-0 -top-px h-0.5" : "inset-y-0 -start-px w-0.5")} />
        <div
          role="slider"
          tabIndex={0}
          aria-label={`Compare ${beforeLabel} and ${afterLabel}`}
          aria-orientation={orientation}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={now}
          aria-valuetext={`${now}% ${beforeLabel.toLowerCase()}`}
          onKeyDown={onKeyDown}
          className="pointer-events-auto absolute start-0 top-1/2 flex size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-background bg-background/30 text-background shadow-raised outline-none backdrop-blur-md transition-transform hover:scale-110 focus-visible:ring-[3px] focus-visible:ring-ring/50 rtl:translate-x-1/2"
          style={vertical ? { insetInlineStart: "50%" } : undefined}
        >
          <ChevronsLeftRight className={cn("size-4 drop-shadow", vertical && "rotate-90")} aria-hidden />
        </div>
      </motion.div>
      <span className="sr-only">{`${beforeLabel} on the ${vertical ? "top" : "start side"}, ${afterLabel} on the ${vertical ? "bottom" : "end side"}. Showing ${Math.round(100 - now)}% ${afterLabel.toLowerCase()}.`}</span>
    </div>
  );
}

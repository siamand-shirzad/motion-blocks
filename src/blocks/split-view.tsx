// Split view: two apps side by side, tablet style, with a grabber between
// them. Drag the grabber and the split follows; let go and it springs to the
// nearest resting point (a third, half or two thirds). Drag it close to an
// edge and the app being squeezed shrinks and fades; release there to close
// it and give the other app the whole screen, then use the restore button to
// split again. The grabber is an ARIA separator: arrow keys step through the
// resting points (mirrored in RTL), Home/End close one side.

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { animate, motion, useMotionValue, useMotionValueEvent, useTransform } from "motion/react";
import { Columns2 } from "lucide-react";

import { cn } from "@/lib/cn";

export type SplitApp = { title: string; content: ReactNode };

export type SplitViewProps = {
  start?: SplitApp;
  end?: SplitApp;
  /** Snap to thirds and halves on release; off leaves the split where it is dropped. */
  snap?: boolean;
  /** Spring liveliness, 0 to 100. */
  bounce?: number;
  /** Corner radius of each app window in px. */
  corner?: number;
  height?: number;
  className?: string;
};

const STOPS = [0, 1 / 3, 1 / 2, 2 / 3, 1];
const CLOSE_AT = 0.14;
const GRABBER = 14;

function NotesApp() {
  return (
    <div className="flex flex-col gap-2 p-3" aria-hidden>
      <span className="text-[13px] font-semibold text-foreground">Trip to Lisbon</span>
      {[88, 70, 94, 52, 76, 40].map((w, i) => (
        <span key={i} className="h-1.5 rounded-full bg-muted" style={{ width: `${w}%` }} />
      ))}
    </div>
  );
}

function MapApp() {
  return (
    <svg aria-hidden className="size-full" preserveAspectRatio="xMidYMid slice" viewBox="0 0 200 200">
      <rect width="200" height="200" style={{ fill: "color-mix(in oklch, var(--chart-2) 12%, var(--card))" }} />
      <path d="M-10 150 C40 120 80 170 130 120 S190 60 220 70" style={{ fill: "none", stroke: "color-mix(in oklch, var(--chart-2) 45%, var(--card))", strokeWidth: 16 }} />
      {[30, 70, 110, 150].map((x) => (
        <line key={x} x1={x} y1="0" x2={x + 30} y2="200" style={{ stroke: "var(--border)", strokeWidth: 3 }} />
      ))}
      <line x1="0" y1="60" x2="200" y2="85" style={{ stroke: "var(--border)", strokeWidth: 5 }} />
      <circle cx="104" cy="86" r="14" style={{ fill: "color-mix(in oklch, var(--primary) 25%, transparent)" }} />
      <circle cx="104" cy="86" r="6" style={{ fill: "var(--primary)", stroke: "var(--card)", strokeWidth: 2.5 }} />
    </svg>
  );
}

export function SplitView({
  start = { title: "Notes", content: <NotesApp /> },
  end = { title: "Maps", content: <MapApp /> },
  snap = true,
  bounce = 30,
  corner = 14,
  height = 220,
  className,
}: SplitViewProps) {
  const root = useRef<HTMLDivElement>(null);
  const ratio = useMotionValue(0.5);
  const [value, setValue] = useState(0.5);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ left: number; width: number; rtl: boolean } | null>(null);
  const spring = { type: "spring" as const, bounce: bounce / 200, visualDuration: 0.45 };

  useMotionValueEvent(ratio, "change", (r) => setValue(r));
  useEffect(() => () => ratio.stop(), [ratio]);

  const startGrow = useTransform(ratio, (r) => r);
  const endGrow = useTransform(ratio, (r) => 1 - r);
  // A window squeezed toward the edge shrinks and fades, hinting it will close.
  const startFade = useTransform(ratio, [0, CLOSE_AT, 0.25], [0.3, 0.55, 1]);
  const endFade = useTransform(ratio, [0.75, 1 - CLOSE_AT, 1], [1, 0.55, 0.3]);
  const startScale = useTransform(ratio, [0, 0.25], [0.9, 1]);
  const endScale = useTransform(ratio, [0.75, 1], [1, 0.9]);
  const startShown = useTransform(ratio, (r) => (r < 0.005 ? "hidden" : "visible"));
  const endShown = useTransform(ratio, (r) => (r > 0.995 ? "hidden" : "visible"));

  const settleTo = (r: number) => animate(ratio, r, spring);
  const rest = (r: number) => {
    if (r < CLOSE_AT) return 0;
    if (r > 1 - CLOSE_AT) return 1;
    if (!snap) return r;
    return STOPS.slice(1, -1).reduce((best, s) => (Math.abs(s - r) < Math.abs(best - r) ? s : best), 0.5);
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const el = root.current;
    if (!el) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const r = el.getBoundingClientRect();
    drag.current = { left: r.left, width: r.width, rtl: getComputedStyle(el).direction === "rtl" };
    ratio.stop();
    setDragging(true);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const raw = Math.min(1, Math.max(0, (e.clientX - d.left) / d.width));
    ratio.set(d.rtl ? 1 - raw : raw);
  };
  const onPointerUp = () => {
    if (!drag.current) return;
    drag.current = null;
    setDragging(false);
    settleTo(rest(ratio.get()));
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const cur = STOPS.reduce((best, s, i) => (Math.abs(s - value) < Math.abs(STOPS[best] - value) ? i : best), 0);
    let next: number | null = null;
    if (e.key === (rtl ? "ArrowLeft" : "ArrowRight")) next = Math.min(STOPS.length - 1, cur + 1);
    else if (e.key === (rtl ? "ArrowRight" : "ArrowLeft")) next = Math.max(0, cur - 1);
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = STOPS.length - 1;
    if (next === null) return;
    e.preventDefault();
    settleTo(STOPS[next]);
  };

  const closed = !dragging && (value < 0.01 || value > 0.99);
  const pane = "relative min-w-0 overflow-hidden border bg-card shadow-card";

  return (
    <div ref={root} style={{ height }} className={cn("relative flex w-full rounded-[calc(var(--radius)+6px)] bg-muted p-1.5", className)}>
      <motion.section aria-label={start.title} style={{ flexGrow: startGrow, flexBasis: 0, opacity: startFade, scale: startScale, visibility: startShown, borderRadius: corner }} className={pane}>
        <div className="flex h-7 items-center border-b px-3 text-[11px] font-semibold">{start.title}</div>
        <div className="h-[calc(100%-1.75rem)] min-w-36">{start.content}</div>
      </motion.section>

      <div
        role="separator"
        aria-orientation="vertical"
        aria-label={`Split between ${start.title} and ${end.title}`}
        aria-valuenow={Math.round(value * 100)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuetext={value < 0.01 ? `${end.title} full screen` : value > 0.99 ? `${start.title} full screen` : `${Math.round(value * 100)}% ${start.title}`}
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
        style={{ width: GRABBER }}
        className="group relative z-10 flex shrink-0 cursor-col-resize touch-none items-center justify-center focus-visible:outline-none"
      >
        <span aria-hidden className="absolute inset-y-0 -inset-x-3" />
        <motion.span
          aria-hidden
          className={cn("w-1 rounded-full transition-colors group-focus-visible:ring-[3px] group-focus-visible:ring-ring/50", dragging ? "bg-primary" : "bg-muted-foreground/40 group-hover:bg-muted-foreground/70")}
          initial={false}
          animate={{ height: dragging ? 56 : 36, width: dragging ? 6 : 4 }}
          transition={{ type: "spring", bounce: 0.45, visualDuration: 0.25 }}
        />
      </div>

      <motion.section aria-label={end.title} style={{ flexGrow: endGrow, flexBasis: 0, opacity: endFade, scale: endScale, visibility: endShown, borderRadius: corner }} className={pane}>
        <div className="flex h-7 items-center border-b px-3 text-[11px] font-semibold">{end.title}</div>
        <div className="h-[calc(100%-1.75rem)] min-w-36">{end.content}</div>
      </motion.section>

      {closed && (
        <motion.button
          type="button"
          onClick={() => settleTo(0.5)}
          initial={{ opacity: 0, y: 8, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          className="absolute inset-x-0 bottom-4 z-20 mx-auto flex h-10 w-36 items-center justify-center gap-2 rounded-full border bg-popover text-xs font-medium shadow-raised focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <Columns2 className="size-4" />
          Split again
        </motion.button>
      )}
    </div>
  );
}

// Resizable panels: an editor-style layout of three panes split by drag
// handles. Dragging a handle resizes its neighbours live; pulling a pane below
// its minimum meets growing resistance, and on release it either springs back
// to the minimum or, when collapsible, folds shut. Double-click a handle to
// restore the starting layout. Handles are ARIA separators: focus one and use
// the arrow keys (mirrored in RTL) to resize, or Enter to fold the pane before
// it.

import { useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { motion } from "motion/react";

import { cn } from "@/lib/cn";

export type ResizablePanel = { id: string; label: string; content: ReactNode };

export type ResizablePanelsProps = {
  panels?: ResizablePanel[];
  /** Starting sizes in percent, one per panel. */
  defaultSizes?: number[];
  /** Smallest size a pane may rest at, in percent. */
  minSize?: number;
  /** Let a pane dragged past its minimum fold shut. */
  collapsible?: boolean;
  /** Corner radius in px. */
  corner?: number;
  height?: number;
  className?: string;
};

function Lines({ widths }: { widths: number[] }) {
  return (
    <div className="flex flex-col gap-2" aria-hidden>
      {widths.map((w, i) => (
        <span key={i} className="h-1.5 rounded-full bg-muted" style={{ width: `${w}%` }} />
      ))}
    </div>
  );
}

const DEFAULT_PANELS: ResizablePanel[] = [
  {
    id: "files",
    label: "Files",
    content: (
      <ul className="flex flex-col gap-1.5 text-xs text-muted-foreground">
        {["app.tsx", "routes.ts", "theme.css", "utils.ts"].map((f) => (
          <li key={f} className="truncate">{f}</li>
        ))}
      </ul>
    ),
  },
  { id: "editor", label: "Editor", content: <Lines widths={[70, 52, 84, 40, 64, 76, 30]} /> },
  {
    id: "preview",
    label: "Preview",
    content: (
      <div className="flex flex-col gap-2" aria-hidden>
        <span className="h-10 rounded-md bg-accent" />
        <Lines widths={[90, 60]} />
      </div>
    ),
  },
];

type Drag = { i: number; x: number; start: number[]; width: number; sign: number };

export function ResizablePanels({
  panels = DEFAULT_PANELS,
  defaultSizes = [24, 46, 30],
  minSize = 18,
  collapsible = true,
  corner = 16,
  height = 210,
  className,
}: ResizablePanelsProps) {
  const [sizes, setSizes] = useState(defaultSizes);
  const [dragging, setDragging] = useState<number | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);

  // Below the minimum the pane resists; it never goes under zero.
  const resist = (v: number) => (v >= minSize ? v : Math.max(0, minSize - (minSize - v) * 0.35));
  // On release a pane under its minimum springs back to it, or folds shut if pulled far enough.
  const finish = (v: number) => (v >= minSize ? v : collapsible && resist(v) < minSize * 0.75 ? 0 : minSize);

  const resize = (i: number, start: number[], delta: number, release: boolean) => {
    const total = start[i] + start[i + 1];
    const raw = Math.min(total, Math.max(0, start[i] + delta));
    const shape = release ? finish : resist;
    let a = shape(raw);
    let b = total - a;
    if (total - raw < minSize) {
      b = shape(total - raw);
      a = total - b;
    }
    setSizes((cur) => cur.map((s, k) => (k === i ? a : k === i + 1 ? b : s)));
  };

  const onPointerDown = (i: number) => (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const el = root.current;
    if (!el) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const rtl = getComputedStyle(el).direction === "rtl";
    const handles = (panels.length - 1) * 12;
    drag.current = { i, x: e.clientX, start: sizes, width: el.clientWidth - handles, sign: rtl ? -1 : 1 };
    setDragging(i);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const sum = d.start.reduce((x, y) => x + y, 0);
    resize(d.i, d.start, (((e.clientX - d.x) * d.sign) / d.width) * sum, false);
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    setDragging(null);
    if (!d) return;
    const sum = d.start.reduce((x, y) => x + y, 0);
    resize(d.i, d.start, (((e.clientX - d.x) * d.sign) / d.width) * sum, true);
  };

  const onKeyDown = (i: number) => (e: KeyboardEvent<HTMLDivElement>) => {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const grow = rtl ? "ArrowLeft" : "ArrowRight";
    const shrink = rtl ? "ArrowRight" : "ArrowLeft";
    let delta = 0;
    if (e.key === grow) delta = 5;
    else if (e.key === shrink) delta = -5;
    else if (e.key === "Enter") delta = sizes[i] > 0 ? -sizes[i] : minSize;
    else return;
    e.preventDefault();
    const target = sizes[i] + delta;
    const total = sizes[i] + sizes[i + 1];
    const a = target <= 0 ? (collapsible ? 0 : minSize) : Math.min(total - minSize, Math.max(minSize, target));
    setSizes((cur) => cur.map((s, k) => (k === i ? a : k === i + 1 ? total - a : s)));
  };

  const spring = { type: "spring" as const, bounce: 0.25, visualDuration: 0.4 };

  return (
    <div
      ref={root}
      style={{ borderRadius: corner, height }}
      className={cn("flex w-full overflow-hidden border bg-card shadow-card", className)}
    >
      {panels.map((p, i) => (
        <div key={p.id} className="contents">
          <motion.section
            aria-label={p.label}
            initial={false}
            animate={{ flexGrow: sizes[i] }}
            transition={dragging !== null ? { duration: 0 } : spring}
            style={{ flexBasis: 0, flexShrink: 1 }}
            className={cn("relative min-w-0 overflow-hidden", i % 2 === 1 && "bg-muted/40")}
          >
            <div className="flex h-full min-w-20 flex-col gap-3 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs font-semibold">{p.label}</span>
                <span
                  dir="ltr"
                  className={cn("text-[10px] tabular-nums text-muted-foreground transition-opacity", dragging !== null && (dragging === i || dragging === i - 1) ? "opacity-100" : "opacity-0")}
                >
                  {Math.round(sizes[i])}%
                </span>
              </div>
              {p.content}
            </div>
          </motion.section>
          {i < panels.length - 1 && (
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label={`Resize ${p.label} and ${panels[i + 1].label}`}
              aria-valuenow={Math.round(sizes[i])}
              aria-valuemin={0}
              aria-valuemax={100}
              tabIndex={0}
              onPointerDown={onPointerDown(i)}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onKeyDown={onKeyDown(i)}
              onDoubleClick={() => setSizes(defaultSizes)}
              className="group relative z-10 flex w-10 shrink-0 cursor-col-resize touch-none items-center justify-center focus-visible:outline-none"
              style={{ marginInline: -14 }}
            >
              <span aria-hidden className={cn("absolute inset-y-0 w-px transition-colors", dragging === i ? "bg-primary" : "bg-border group-hover:bg-ring")} />
              <motion.span
                aria-hidden
                className={cn(
                  "relative w-1.5 rounded-full border bg-card shadow-card transition-colors group-focus-visible:ring-[3px] group-focus-visible:ring-ring/50",
                  dragging === i && "border-primary bg-primary",
                )}
                initial={false}
                animate={{ height: dragging === i ? 44 : 26 }}
                whileHover={{ height: 36 }}
                transition={{ type: "spring", bounce: 0.4, visualDuration: 0.25 }}
              />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

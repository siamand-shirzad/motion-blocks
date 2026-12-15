// Resize frame: a responsive preview window you resize by its edges, like a
// browser's device mode. Drag the end edge, the bottom edge or the corner; a
// live size badge reads out the emulated viewport (dir="ltr", 1 px = 4 px of
// viewport) and the page inside reflows from one to three columns as you
// cross breakpoints. With snapping on, letting go springs the width to the
// nearest device (phone, tablet, desktop). The edge handles are ARIA
// separators: arrow keys resize, mirrored in RTL where the end edge is on the
// left.

import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, animate, motion, useMotionValue, useMotionValueEvent, useTransform } from "motion/react";
import { Monitor, Smartphone, Tablet } from "lucide-react";

import { cn } from "@/lib/cn";

export type ResizeFrameProps = {
  /** Show the live viewport size badge. */
  showSize?: boolean;
  /** Spring the width to the nearest device size on release. */
  snap?: boolean;
  /** Corner radius of the frame in px. */
  corner?: number;
  /** Height of the stage in px. */
  height?: number;
  className?: string;
};

const ZOOM = 4;
const DEVICES = [
  { name: "Phone", width: 390, icon: Smartphone },
  { name: "Tablet", width: 820, icon: Tablet },
  { name: "Desktop", width: 1280, icon: Monitor },
];
const MIN_W = 300 / ZOOM;
const MIN_H = 96;

function deviceFor(viewport: number) {
  return viewport < 640 ? 0 : viewport < 1024 ? 1 : 2;
}

type Drag = { x: number; y: number; w: number; h: number; axis: "x" | "y" | "xy"; sign: number };

export function ResizeFrame({ showSize = true, snap = true, corner = 12, height = 230, className }: ResizeFrameProps) {
  const stage = useRef<HTMLDivElement>(null);
  const [maxW, setMaxW] = useState(320);
  const maxH = height - 16;
  const w = useMotionValue(240);
  const h = useMotionValue(160);
  const [device, setDevice] = useState(deviceFor(240 * ZOOM));
  const [active, setActive] = useState(false);
  const drag = useRef<Drag | null>(null);

  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const m = el.clientWidth - 16;
      setMaxW(m);
      if (w.get() > m) w.set(m);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [w]);

  useMotionValueEvent(w, "change", (v) => setDevice(deviceFor(v * ZOOM)));
  const size = useTransform(() => `${Math.round(w.get() * ZOOM)} × ${Math.round(h.get() * ZOOM)}`);

  const clampW = (v: number) => Math.min(maxW, Math.max(MIN_W, v));
  const clampH = (v: number) => Math.min(maxH, Math.max(MIN_H, v));

  const begin = (axis: Drag["axis"]) => (e: ReactPointerEvent<HTMLElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    e.stopPropagation();
    w.stop();
    const rtl = stage.current ? getComputedStyle(stage.current).direction === "rtl" : false;
    drag.current = { x: e.clientX, y: e.clientY, w: w.get(), h: h.get(), axis, sign: rtl ? -1 : 1 };
    setActive(true);
  };
  const move = (e: ReactPointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d) return;
    if (d.axis !== "y") w.set(clampW(d.w + (e.clientX - d.x) * d.sign));
    if (d.axis !== "x") h.set(clampH(d.h + (e.clientY - d.y)));
  };
  const end = () => {
    const d = drag.current;
    drag.current = null;
    setActive(false);
    if (!d || !snap || d.axis === "y") return;
    const target = clampW(DEVICES[deviceFor(w.get() * ZOOM)].width / ZOOM);
    animate(w, target, { type: "spring", bounce: 0.3, visualDuration: 0.4 });
  };
  const handle = (axis: Drag["axis"]) => ({
    onPointerDown: begin(axis),
    onPointerMove: move,
    onPointerUp: end,
    onPointerCancel: end,
  });

  const onKey = (axis: "x" | "y") => (e: KeyboardEvent<HTMLDivElement>) => {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const step = e.shiftKey ? 40 : 8;
    const k = e.key;
    if (axis === "x" && (k === "ArrowLeft" || k === "ArrowRight")) {
      e.preventDefault();
      const grow = (k === "ArrowRight") !== rtl;
      animate(w, clampW(w.get() + (grow ? step : -step)), { type: "spring", bounce: 0.2, visualDuration: 0.2 });
    } else if (axis === "y" && (k === "ArrowUp" || k === "ArrowDown")) {
      e.preventDefault();
      animate(h, clampH(h.get() + (k === "ArrowDown" ? step : -step)), { type: "spring", bounce: 0.2, visualDuration: 0.2 });
    }
  };

  const cols = device + 1;
  const Device = DEVICES[device].icon;
  const grip = "rounded-full bg-muted-foreground/40 transition-colors group-hover:bg-primary group-focus-visible:bg-primary";

  return (
    <div ref={stage} style={{ height }} className={cn("relative w-full overflow-hidden rounded-[calc(var(--radius)+4px)] border border-dashed bg-muted/40 p-2", className)}>
      <motion.div
        style={{ width: w, height: h, borderRadius: corner }}
        className={cn("relative border bg-card shadow-raised transition-[box-shadow]", active && "ring-2 ring-primary/40")}
      >
        {/* The emulated page. */}
        <div style={{ borderRadius: corner }} className="flex size-full flex-col overflow-hidden" aria-hidden>
          <div className="flex h-6 shrink-0 items-center gap-1 border-b px-2">
            <span className="size-1.5 rounded-full bg-destructive/70" />
            <span className="size-1.5 rounded-full bg-warning/80" />
            <span className="size-1.5 rounded-full bg-success/80" />
            <span className="ms-2 h-2 flex-1 rounded-full bg-muted" />
          </div>
          <div className="flex-1 p-2">
            <span className="mb-2 block h-2 w-1/2 rounded-full bg-foreground/15" />
            <motion.div layout className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
              {Array.from({ length: 6 }, (_, i) => (
                <motion.span layout key={i} transition={{ type: "spring", bounce: 0.2, visualDuration: 0.35 }} className={cn("h-8 rounded-md", i === 0 ? "bg-accent" : "bg-muted")} />
              ))}
            </motion.div>
          </div>
        </div>

        <AnimatePresence>
          {showSize && (
            <motion.span
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              dir="ltr"
              aria-hidden
              className="pointer-events-none absolute bottom-2 start-2 flex items-center gap-1.5 rounded-full bg-foreground px-2 py-1 text-[10px] font-medium tabular-nums text-background shadow-raised"
            >
              <Device className="size-3" />
              <motion.span>{size}</motion.span>
            </motion.span>
          )}
        </AnimatePresence>

        {/* End edge, bottom edge and corner handles. */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Frame width"
          aria-valuenow={Math.round(w.get() * ZOOM)}
          aria-valuetext={`${Math.round(w.get() * ZOOM)} pixels, ${DEVICES[device].name}`}
          tabIndex={0}
          onKeyDown={onKey("x")}
          {...handle("x")}
          className="group absolute inset-y-0 -end-5 flex w-10 cursor-ew-resize touch-none items-center justify-center focus-visible:outline-none"
        >
          <span className={cn("h-8 w-1", grip)} />
        </div>
        <div
          role="separator"
          aria-orientation="horizontal"
          aria-label="Frame height"
          aria-valuenow={Math.round(h.get() * ZOOM)}
          tabIndex={0}
          onKeyDown={onKey("y")}
          {...handle("y")}
          className="group absolute inset-x-0 -bottom-5 flex h-10 cursor-ns-resize touch-none items-center justify-center focus-visible:outline-none"
        >
          <span className={cn("h-1 w-8", grip)} />
        </div>
        <div aria-hidden {...handle("xy")} className="group absolute -bottom-3 -end-3 z-10 size-8 cursor-nwse-resize touch-none rtl:cursor-nesw-resize">
          <span className="absolute bottom-3 end-3 size-3 rounded-ee-[5px] border-b-2 border-e-2 border-muted-foreground/50 transition-colors group-hover:border-primary" />
        </div>
      </motion.div>
    </div>
  );
}

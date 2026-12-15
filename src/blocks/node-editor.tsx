// Node editor: a visual-programming canvas. Typed nodes (number, text, image) carry
// input and output ports; drag from a port to pull out a live bezier wire and drop it
// on a port of the same colour. Mismatched ports (or a wire that would loop back)
// refuse with a shake. Drag a wire off an input to pick it back up. Nodes hold inline
// controls (slider, select, text) and a Result node evaluates the graph live, so moving
// a slider restyles everything downstream. Auto-layout flows the graph into columns
// with an animated reflow; a minimap, undo/redo and JSON export are built in.
//
// Pan with space+drag, the middle button, a trackpad scroll (once the board has focus)
// or by dragging the background; zoom with ctrl/cmd+wheel or a two-finger pinch.
// Keys: arrows nudge (shift = 4x), Delete removes, Ctrl+Z / Ctrl+Shift+Z undo and redo,
// Ctrl+D duplicates, Escape deselects, Ctrl+0 fits. Nodes are focusable and announce
// changes through a polite live region. The canvas is left-to-right; chrome uses
// logical sides, so toolbars mirror in RTL. Motion calms down with reduced motion.

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Droplets, Download, Image as ImageIcon, Maximize, Minus, Network, Plus, Redo2, Sigma, Sparkles, Type, Undo2, Hash, CaseSensitive, Trash, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound, type SoundName } from "@/lib/sound";


// ---------------------------------------------------------------------------
// Canvas kit: camera (pan, pinch, wheel zoom, glide), history, chrome. The
// canvas is always left-to-right; the toolbars around it use logical sides.
// ---------------------------------------------------------------------------

type Cam = { x: number; y: number; k: number };
type Rect = { x: number; y: number; w: number; h: number };
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const GLASS = "rounded-2xl border bg-popover/85 text-popover-foreground shadow-raised backdrop-blur-xl";
const FOCUS = "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";
const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const isTyping = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

function useCamera(minK: number, maxK: number, getBounds: () => Rect | null) {
  const box = useRef<HTMLDivElement>(null);
  const [cam, setCamState] = useState<Cam>({ x: 0, y: 0, k: 1 });
  const camRef = useRef(cam);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const sizeRef = useRef(size);
  const raf = useRef(0);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pan = useRef<{ id: number; sx: number; sy: number; cx: number; cy: number } | null>(null);
  const pinch = useRef<{ d: number; k: number; wx: number; wy: number } | null>(null);
  const spaceRef = useRef(false);
  const [space, setSpace] = useState(false);
  const [panning, setPanning] = useState(false);
  const boundsRef = useRef(getBounds);
  boundsRef.current = getBounds;

  const setCam = useCallback((c: Cam) => {
    camRef.current = c;
    setCamState(c);
  }, []);
  const glide = useCallback(
    (to: Cam, instant?: boolean) => {
      cancelAnimationFrame(raf.current);
      const from = camRef.current;
      if (instant || reducedMotion()) return setCam(to);
      const t0 = performance.now();
      const step = (t: number) => {
        const p = Math.min(1, (t - t0) / 420);
        const e = 1 - Math.pow(1 - p, 3);
        setCam({ x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, k: from.k * Math.pow(to.k / from.k, e) });
        if (p < 1) raf.current = requestAnimationFrame(step);
      };
      raf.current = requestAnimationFrame(step);
    },
    [setCam],
  );
  const fit = useCallback(
    (r?: Rect | null, instant?: boolean) => {
      const s = sizeRef.current;
      const b = r === undefined ? boundsRef.current() : r;
      if (!b || !s.w) return;
      const pad = Math.min(64, s.w * 0.09);
      const k = clamp(Math.min((s.w - pad * 2) / Math.max(b.w, 1), (s.h - pad * 2 - 40) / Math.max(b.h, 1)), minK, 1.25);
      glide({ k, x: s.w / 2 - (b.x + b.w / 2) * k, y: (s.h - 40) / 2 - (b.y + b.h / 2) * k }, instant);
    },
    [glide, minK],
  );
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let first = true;
    const ro = new ResizeObserver(() => {
      const next = { w: el.clientWidth, h: el.clientHeight };
      sizeRef.current = next;
      setSize(next);
      if (first && next.w > 0) {
        first = false;
        fit(undefined, true);
      }
    });
    ro.observe(el);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(raf.current);
    };
  }, [fit]);
  const zoomAt = useCallback(
    (px: number, py: number, f: number) => {
      cancelAnimationFrame(raf.current);
      const c = camRef.current;
      const k = clamp(c.k * f, minK, maxK);
      const r = k / c.k;
      setCam({ k, x: px - (px - c.x) * r, y: py - (py - c.y) * r });
    },
    [minK, maxK, setCam],
  );
  /** Zoom around the middle of the canvas with a glide (buttons, keys). */
  const zoomStep = useCallback(
    (f: number, to?: number) => {
      const s = sizeRef.current;
      const c = camRef.current;
      const k = clamp(to ?? c.k * f, minK, maxK);
      const r = k / c.k;
      glide({ k, x: s.w / 2 - (s.w / 2 - c.x) * r, y: s.h / 2 - (s.h / 2 - c.y) * r });
    },
    [glide, minK, maxK],
  );
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const on = (e: WheelEvent) => {
      const r = el.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.0125));
      } else if (el.parentElement?.matches(":focus-within")) {
        // Plain wheel pans only once the board is engaged, so the page still scrolls past a card.
        e.preventDefault();
        cancelAnimationFrame(raf.current);
        const c = camRef.current;
        setCam({ ...c, x: c.x - e.deltaX, y: c.y - e.deltaY });
      }
    };
    el.addEventListener("wheel", on, { passive: false });
    return () => el.removeEventListener("wheel", on);
  }, [zoomAt, setCam]);

  const toWorld = useCallback((cx: number, cy: number) => {
    const r = box.current!.getBoundingClientRect();
    const c = camRef.current;
    return { x: (cx - r.left - c.x) / c.k, y: (cy - r.top - c.y) / c.k };
  }, []);
  const toScreen = (wx: number, wy: number) => ({ x: wx * cam.k + cam.x, y: wy * cam.k + cam.y });
  const beginPan = useCallback((e: { pointerId: number; clientX: number; clientY: number }) => {
    cancelAnimationFrame(raf.current);
    const c = camRef.current;
    pan.current = { id: e.pointerId, sx: e.clientX, sy: e.clientY, cx: c.x, cy: c.y };
    setPanning(true);
    try {
      box.current?.setPointerCapture(e.pointerId);
    } catch {
      /* pointer already gone */
    }
  }, []);
  const gesture = {
    onPointerDownCapture: (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.pointerType === "mouse") pointers.current.clear();
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.current.size === 2) {
        const [a, b] = [...pointers.current.values()];
        const r = e.currentTarget.getBoundingClientRect();
        const c = camRef.current;
        pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, k: c.k, wx: ((a.x + b.x) / 2 - r.left - c.x) / c.k, wy: ((a.y + b.y) / 2 - r.top - c.y) / c.k };
        pan.current = null;
        setPanning(false);
        e.stopPropagation();
      } else if (e.button === 1 || (spaceRef.current && e.button === 0)) {
        e.preventDefault();
        e.stopPropagation();
        beginPan(e);
      }
    },
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
      if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch.current && pointers.current.size >= 2) {
        const [a, b] = [...pointers.current.values()];
        const r = e.currentTarget.getBoundingClientRect();
        const k = clamp(pinch.current.k * (Math.hypot(a.x - b.x, a.y - b.y) / pinch.current.d), minK, maxK);
        const mx = (a.x + b.x) / 2 - r.left;
        const my = (a.y + b.y) / 2 - r.top;
        setCam({ k, x: mx - pinch.current.wx * k, y: my - pinch.current.wy * k });
      } else if (pan.current?.id === e.pointerId) {
        const p = pan.current;
        setCam({ ...camRef.current, x: p.cx + e.clientX - p.sx, y: p.cy + e.clientY - p.sy });
      }
    },
    onPointerUp: (e: React.PointerEvent<HTMLDivElement>) => end(e.pointerId),
    onPointerCancel: (e: React.PointerEvent<HTMLDivElement>) => end(e.pointerId),
  };
  function end(id: number) {
    pointers.current.delete(id);
    if (pointers.current.size < 2) pinch.current = null;
    if (pan.current?.id === id) {
      pan.current = null;
      setPanning(false);
    }
  }
  const busy = () => pinch.current !== null;
  const keyDown = (e: React.KeyboardEvent): boolean => {
    if (isTyping(e.target)) return false;
    if (e.key === " " && !(e.target instanceof HTMLButtonElement)) {
      spaceRef.current = true;
      setSpace(true);
      e.preventDefault();
      return true;
    }
    if ((e.metaKey || e.ctrlKey) && (e.key === "=" || e.key === "+")) return e.preventDefault(), zoomStep(1.25), true;
    if ((e.metaKey || e.ctrlKey) && e.key === "-") return e.preventDefault(), zoomStep(0.8), true;
    if ((e.metaKey || e.ctrlKey) && e.key === "0") return e.preventDefault(), fit(), true;
    return false;
  };
  const keyUp = (e: React.KeyboardEvent) => {
    if (e.key === " ") {
      spaceRef.current = false;
      setSpace(false);
    }
  };
  const releaseSpace = () => {
    spaceRef.current = false;
    setSpace(false);
  };
  return { box, cam, camRef, size, space, panning, gesture, toWorld, toScreen, beginPan, busy, zoomAt, zoomStep, glide, fit, setCam, keyDown, keyUp, releaseSpace };
}

function useHistory<T>(initial: T) {
  const [doc, setDoc] = useState(initial);
  const ref = useRef(initial);
  const past = useRef<T[]>([]);
  const future = useRef<T[]>([]);
  const lastEdit = useRef(0);
  const [, bump] = useState(0);
  const set = useCallback((n: T | ((d: T) => T)) => {
    const v = typeof n === "function" ? (n as (d: T) => T)(ref.current) : n;
    ref.current = v;
    setDoc(v);
  }, []);
  const mark = useCallback(() => {
    past.current = [...past.current.slice(-79), ref.current];
    future.current = [];
    bump((n) => n + 1);
  }, []);
  const commit = useCallback(
    (n: T | ((d: T) => T)) => {
      mark();
      set(n);
    },
    [mark, set],
  );
  /** Like commit, but a quick run of edits (typing, a slider) is one undo step. */
  const edit = useCallback(
    (n: T | ((d: T) => T)) => {
      const now = Date.now();
      if (now - lastEdit.current > 700) mark();
      lastEdit.current = now;
      set(n);
    },
    [mark, set],
  );
  const undo = useCallback(() => {
    const p = past.current.pop();
    if (p === undefined) return false;
    future.current.push(ref.current);
    set(p);
    bump((n) => n + 1);
    return true;
  }, [set]);
  const redo = useCallback(() => {
    const f = future.current.pop();
    if (f === undefined) return false;
    past.current.push(ref.current);
    set(f);
    bump((n) => n + 1);
    return true;
  }, [set]);
  return { doc, ref, set, mark, commit, edit, undo, redo, canUndo: past.current.length > 0, canRedo: future.current.length > 0 };
}

/** Runs `apply(t)` with t easing 0 → 1 (instant when motion is reduced). */
function useTween() {
  const raf = useRef(0);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  return useCallback((apply: (t: number) => void, ms = 480) => {
    cancelAnimationFrame(raf.current);
    if (reducedMotion()) return apply(1);
    const t0 = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / ms);
      apply(1 - Math.pow(1 - p, 4));
      if (p < 1) raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
  }, []);
}

/** Follows one pointer on the window until it is released (drags that outlive the element under them). */
function useTracker() {
  const off = useRef<(() => void) | null>(null);
  useEffect(() => () => off.current?.(), []);
  return useCallback((move: (e: PointerEvent) => void, up: (e: PointerEvent, cancelled: boolean) => void) => {
    off.current?.();
    const cleanup = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      off.current = null;
    };
    const onUp = (e: PointerEvent) => (cleanup(), up(e, false));
    const onCancel = (e: PointerEvent) => (cleanup(), up(e, true));
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    off.current = cleanup;
  }, []);
}

function download(name: string, data: string | Blob, mime = "text/plain") {
  const blob = typeof data === "string" ? new Blob([data], { type: mime }) : data;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
const dotGrid = (c: Cam, step = 24): React.CSSProperties => {
  const s = step * c.k;
  return {
    backgroundImage: "radial-gradient(circle, color-mix(in oklch, var(--foreground) 18%, transparent) 1px, transparent 1.3px)",
    backgroundSize: `${s}px ${s}px`,
    backgroundPosition: `${c.x}px ${c.y}px`,
    opacity: s < 7 ? 0 : 1,
  };
};

function Btn({ label, onClick, active, disabled, children, className }: { label: string; onClick?: () => void; active?: boolean; disabled?: boolean; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex size-10 shrink-0 touch-manipulation items-center justify-center rounded-xl text-foreground transition-[background-color,transform,opacity] duration-150 hover:bg-muted active:scale-90 disabled:opacity-35",
        active && "bg-accent text-accent-foreground",
        FOCUS,
        className,
      )}
    >
      {children}
    </button>
  );
}
const Sep = () => <span aria-hidden className="mx-0.5 h-5 w-px shrink-0 bg-border" />;
/** The floating glass bar along the bottom of a board. */
function Dock({ children, label }: { children: ReactNode; label: string }) {
  return (
    <motion.div
      role="toolbar"
      aria-label={label}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 300, damping: 28 }}
      className={cn(GLASS, "absolute inset-x-3 bottom-3 mx-auto flex w-fit max-w-[calc(100%-1.5rem)] items-center gap-0.5 overflow-x-auto p-1 [scrollbar-width:none]")}
    >
      {children}
    </motion.div>
  );
}
function HistoryButtons({ h, onSound }: { h: { undo: () => boolean; redo: () => boolean; canUndo: boolean; canRedo: boolean }; onSound: (n: SoundName) => void }) {
  return (
    <>
      <Btn label="Undo (Ctrl+Z)" disabled={!h.canUndo} onClick={() => h.undo() && onSound("tap")}>
        <Undo2 className="size-4" />
      </Btn>
      <Btn label="Redo (Ctrl+Shift+Z)" disabled={!h.canRedo} onClick={() => h.redo() && onSound("tap")}>
        <Redo2 className="size-4" />
      </Btn>
    </>
  );
}
function ZoomButtons({ k, onIn, onOut, onFit, onReset }: { k: number; onIn: () => void; onOut: () => void; onFit: () => void; onReset: () => void }) {
  return (
    <>
      <span className="flex items-center gap-0.5 @max-sm:hidden">
        <Btn label="Zoom out" onClick={onOut}>
          <Minus className="size-4" />
        </Btn>
        <button
          type="button"
          aria-label="Reset zoom to 100%"
          onClick={onReset}
          className={cn("h-10 min-w-12 rounded-xl px-1 text-xs font-medium tabular-nums text-muted-foreground transition-colors hover:bg-muted", FOCUS)}
        >
          {Math.round(k * 100)}%
        </button>
        <Btn label="Zoom in" onClick={onIn}>
          <Plus className="size-4" />
        </Btn>
      </span>
      <Btn label="Fit to screen (Ctrl+0)" onClick={onFit}>
        <Maximize className="size-4" />
      </Btn>
    </>
  );
}
function Minimap({ items, cam, size, onGo }: { items: (Rect & { c?: string })[]; cam: Cam; size: { w: number; h: number }; onGo: (x: number, y: number) => void }) {
  const W = 148;
  const H = 96;
  const view = { x: -cam.x / cam.k, y: -cam.y / cam.k, w: size.w / cam.k, h: size.h / cam.k };
  const all = [...items, view];
  const x0 = Math.min(...all.map((r) => r.x)) - 20;
  const y0 = Math.min(...all.map((r) => r.y)) - 20;
  const x1 = Math.max(...all.map((r) => r.x + r.w)) + 20;
  const y1 = Math.max(...all.map((r) => r.y + r.h)) + 20;
  const s = Math.min(W / (x1 - x0), H / (y1 - y0));
  const ox = (W - (x1 - x0) * s) / 2 - x0 * s;
  const oy = (H - (y1 - y0) * s) / 2 - y0 * s;
  const go = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    onGo((e.clientX - r.left - ox) / s, (e.clientY - r.top - oy) / s);
  };
  return (
    <svg
      role="img"
      aria-label="Minimap. Click or drag to move the view."
      width={W}
      height={H}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        go(e);
      }}
      onPointerMove={(e) => e.buttons === 1 && go(e)}
      className={cn(GLASS, "absolute end-3 top-3 hidden cursor-pointer touch-none rounded-xl @md:block")}
    >
      {items.map((r, i) => (
        <rect key={i} x={r.x * s + ox} y={r.y * s + oy} width={Math.max(2, r.w * s)} height={Math.max(2, r.h * s)} rx={1.5} style={{ fill: r.c ?? "color-mix(in oklch, var(--foreground) 38%, transparent)" }} />
      ))}
      <rect x={view.x * s + ox} y={view.y * s + oy} width={view.w * s} height={view.h * s} rx={3} style={{ fill: "color-mix(in oklch, var(--primary) 12%, transparent)", stroke: "var(--primary)" }} strokeWidth={1.2} />
    </svg>
  );
}
function Hint({ children }: { children: ReactNode }) {
  return <p className="pointer-events-none absolute start-3 top-3 hidden max-w-[60%] truncate rounded-full bg-background/80 px-3 py-1.5 text-[11px] text-muted-foreground backdrop-blur @lg:block">{children}</p>;
}


// ---------------------------------------------------------------------------
// Graph model
// ---------------------------------------------------------------------------

export type PortType = "number" | "text" | "image";
type Img = { hue: number; spread: number };
type Val = number | string | Img;
export type NodeKind = "slider" | "text" | "math" | "gradient" | "case" | "result";
export type NodeData = { v?: number; s?: string; op?: string; label?: string; min?: number; max?: number; step?: number };
export type GraphNode = { id: string; kind: NodeKind; x: number; y: number; data: NodeData };
export type GraphWire = { id: string; from: string; fromPort: number; to: string; toPort: number };
export type GraphDoc = { nodes: GraphNode[]; wires: GraphWire[] };
type PortRef = { node: string; port: number; side: "in" | "out" };

const TYPE_COLOR: Record<PortType, string> = { number: "var(--chart-1)", text: "var(--chart-3)", image: "var(--chart-4)" };
const HEAD = 34;
const ROW = 28;
const COL = 290;

type Spec = { title: string; icon: LucideIcon; w: number; ins: { name: string; type: PortType }[]; outs: { name: string; type: PortType }[]; extra: number };
const SPEC: Record<NodeKind, Spec> = {
  slider: { title: "Number", icon: Hash, w: 190, ins: [], outs: [{ name: "value", type: "number" }], extra: 46 },
  text: { title: "Text", icon: Type, w: 190, ins: [], outs: [{ name: "text", type: "text" }], extra: 46 },
  math: { title: "Math", icon: Sigma, w: 190, ins: [{ name: "a", type: "number" }, { name: "b", type: "number" }], outs: [{ name: "result", type: "number" }], extra: 46 },
  gradient: { title: "Gradient", icon: Droplets, w: 190, ins: [{ name: "hue", type: "number" }, { name: "spread", type: "number" }], outs: [{ name: "image", type: "image" }], extra: 40 },
  case: { title: "Letter case", icon: CaseSensitive, w: 190, ins: [{ name: "text", type: "text" }], outs: [{ name: "text", type: "text" }], extra: 46 },
  result: { title: "Result", icon: Sparkles, w: 230, ins: [{ name: "image", type: "image" }, { name: "title", type: "text" }, { name: "glow", type: "number" }], outs: [], extra: 150 },
};
const MENU: { kind: NodeKind; icon: LucideIcon; hint: string }[] = [
  { kind: "slider", icon: Hash, hint: "A number you set with a slider" },
  { kind: "text", icon: Type, hint: "A line of text" },
  { kind: "math", icon: Sigma, hint: "Add, multiply, min, max" },
  { kind: "gradient", icon: Droplets, hint: "An image from a hue and spread" },
  { kind: "case", icon: CaseSensitive, hint: "Upper, lower or title case" },
  { kind: "result", icon: ImageIcon, hint: "Shows what the graph makes" },
];
const OPS: Record<string, string[]> = { math: ["add", "subtract", "multiply", "min", "max"], case: ["upper", "lower", "title"] };

const nodeH = (n: GraphNode) => HEAD + Math.max(1, SPEC[n.kind].ins.length, SPEC[n.kind].outs.length) * ROW + SPEC[n.kind].extra;
const portPos = (n: GraphNode, side: "in" | "out", i: number) => ({ x: n.x + (side === "out" ? SPEC[n.kind].w : 0), y: n.y + HEAD + i * ROW + ROW / 2 });
const portType = (d: GraphDoc, r: PortRef) => {
  const n = d.nodes.find((x) => x.id === r.node);
  return n ? SPEC[n.kind][r.side === "in" ? "ins" : "outs"][r.port]?.type : undefined;
};
const boundsOf = (nodes: GraphNode[]): Rect | null => {
  if (!nodes.length) return null;
  const x0 = Math.min(...nodes.map((n) => n.x));
  const y0 = Math.min(...nodes.map((n) => n.y));
  const x1 = Math.max(...nodes.map((n) => n.x + SPEC[n.kind].w));
  const y1 = Math.max(...nodes.map((n) => n.y + nodeH(n)));
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
};
function reaches(d: GraphDoc, a: string, b: string, seen = new Set<string>()): boolean {
  if (a === b) return true;
  if (seen.has(a)) return false;
  seen.add(a);
  return d.wires.some((w) => w.from === a && reaches(d, w.to, b, seen));
}
function canConnect(d: GraphDoc, a: PortRef, b: PortRef) {
  if (a.side === b.side || a.node === b.node || portType(d, a) !== portType(d, b)) return false;
  const [out, inn] = a.side === "out" ? [a, b] : [b, a];
  return !reaches(d, inn.node, out.node);
}
function nearestPort(d: GraphDoc, x: number, y: number, r = 20): PortRef | null {
  let best: PortRef | null = null;
  let bd = r;
  for (const n of d.nodes)
    for (const side of ["in", "out"] as const)
      SPEC[n.kind][side === "in" ? "ins" : "outs"].forEach((_, i) => {
        const p = portPos(n, side, i);
        const dist = Math.hypot(p.x - x, p.y - y);
        if (dist < bd) {
          bd = dist;
          best = { node: n.id, port: i, side };
        }
      });
  return best;
}
const curve = (a: { x: number; y: number }, b: { x: number; y: number }, tension: number) => {
  const dx = clamp(Math.abs(b.x - a.x) * tension, 40, 240);
  return `M${a.x},${a.y} C${a.x + dx},${a.y} ${b.x - dx},${b.y} ${b.x},${b.y}`;
};

/** Evaluates every port of the graph; unconnected inputs fall back to neutral defaults. */
function evaluate(d: GraphDoc) {
  const cache = new Map<string, Val | undefined>();
  const busy = new Set<string>();
  const input = (n: GraphNode, i: number): Val | undefined => {
    const w = d.wires.find((x) => x.to === n.id && x.toPort === i);
    return w ? out(w.from, w.fromPort) : undefined;
  };
  const num = (v: Val | undefined) => (typeof v === "number" ? v : undefined);
  const out = (id: string, port: number): Val | undefined => {
    const key = id + ":" + port;
    if (cache.has(key)) return cache.get(key);
    const n = d.nodes.find((x) => x.id === id);
    if (!n || busy.has(id)) return undefined;
    busy.add(id);
    let v: Val | undefined;
    if (n.kind === "slider") v = n.data.v ?? 0;
    else if (n.kind === "text") v = n.data.s ?? "";
    else if (n.kind === "math") {
      const a = num(input(n, 0)) ?? 0;
      const b = num(input(n, 1)) ?? (n.data.op === "multiply" ? 1 : 0);
      const op = n.data.op ?? "add";
      v = op === "add" ? a + b : op === "subtract" ? a - b : op === "multiply" ? a * b : op === "min" ? Math.min(a, b) : Math.max(a, b);
    } else if (n.kind === "gradient") v = { hue: num(input(n, 0)) ?? 220, spread: num(input(n, 1)) ?? 40 };
    else if (n.kind === "case") {
      const s = String(input(n, 0) ?? "");
      const op = n.data.op ?? "upper";
      v = op === "upper" ? s.toUpperCase() : op === "lower" ? s.toLowerCase() : s.replace(/\b\w/g, (c) => c.toUpperCase());
    }
    busy.delete(id);
    cache.set(key, v);
    return v;
  };
  return { out, input };
}
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2));

let uid = 0;
const nid = (p: string) => `${p}${Date.now().toString(36)}${(uid++).toString(36)}`;

function sampleGraph(): GraphDoc {
  const N = (id: string, kind: NodeKind, x: number, y: number, data: NodeData): GraphNode => ({ id, kind, x, y, data });
  const W = (id: string, from: string, fromPort: number, to: string, toPort: number): GraphWire => ({ id, from, fromPort, to, toPort });
  return {
    nodes: [
      N("hue", "slider", 0, 0, { label: "Hue", v: 262, min: 0, max: 360, step: 1 }),
      N("spread", "slider", 0, 134, { label: "Spread", v: 70, min: 0, max: 180, step: 1 }),
      N("boost", "slider", 0, 268, { label: "Intensity", v: 1.2, min: 0, max: 2, step: 0.05 }),
      N("mul", "math", COL, 196, { op: "multiply" }),
      N("name", "text", COL, 0, { s: "Aurora" }),
      N("grad", "gradient", COL * 2, 0, {}),
      N("case", "case", COL * 2, 176, { op: "upper" }),
      N("res", "result", COL * 3, 24, {}),
    ],
    wires: [W("w1", "hue", 0, "grad", 0), W("w2", "spread", 0, "mul", 0), W("w3", "boost", 0, "mul", 1), W("w4", "mul", 0, "grad", 1), W("w5", "name", 0, "case", 0), W("w6", "grad", 0, "res", 0), W("w7", "case", 0, "res", 1), W("w8", "boost", 0, "res", 2)],
  };
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export type NodeEditorProps = {
  defaultValue?: GraphDoc;
  onChange?: (doc: GraphDoc) => void;
  /** Grid size nodes snap to while dragging, in px (0 = free). */
  snap?: number;
  /** How far wires bow out of a port, 0.15 (tight) to 0.9 (loose). */
  tension?: number;
  minimap?: boolean;
  sound?: boolean;
  className?: string;
};

export function NodeEditor({ defaultValue, onChange, snap = 8, tension = 0.5, minimap = true, sound = true, className }: NodeEditorProps) {
  const h = useHistory<GraphDoc>(defaultValue ?? sampleGraph());
  const doc = h.doc;
  const cam = useCamera(0.15, 2, () => boundsOf(h.ref.current.nodes));
  const track = useTracker();
  const tween = useTween();
  const snd = (n: SoundName, v?: number) => sound && playSound(n, v);

  const [sel, setSel] = useState<string[]>([]);
  const [selWire, setSelWire] = useState<string | null>(null);
  const [link, setLink] = useState<{ fixed: PortRef; x: number; y: number; hover: PortRef | null } | null>(null);
  const [shake, setShake] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const [status, setStatus] = useState("");

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else onChangeRef.current?.(doc);
  }, [doc]);
  useEffect(() => {
    if (!shake) return;
    const t = window.setTimeout(() => setShake(null), 420);
    return () => window.clearTimeout(t);
  }, [shake]);

  const ev = evaluate(doc);
  const sn = (v: number) => (snap > 0 ? Math.round(v / snap) * snap : v);

  // ---- node dragging -------------------------------------------------------
  const startNode = (e: React.PointerEvent, n: GraphNode) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest("[data-nodrag]")) return;
    e.stopPropagation();
    const ids = sel.includes(n.id) ? sel : e.shiftKey ? [...sel, n.id] : [n.id];
    setSel(ids);
    setSelWire(null);
    snd("select");
    const start = new Map(h.ref.current.nodes.filter((x) => ids.includes(x.id)).map((x) => [x.id, { x: x.x, y: x.y }]));
    const sx = e.clientX;
    const sy = e.clientY;
    let moved = false;
    let lastCell = "";
    track(
      (m) => {
        if (cam.busy()) return;
        const dx = (m.clientX - sx) / cam.camRef.current.k;
        const dy = (m.clientY - sy) / cam.camRef.current.k;
        if (!moved) {
          if (Math.hypot(dx, dy) * cam.camRef.current.k < 4) return;
          moved = true;
          h.mark();
        }
        h.set((d) => ({ ...d, nodes: d.nodes.map((x) => (start.has(x.id) ? { ...x, x: sn(start.get(x.id)!.x + dx), y: sn(start.get(x.id)!.y + dy) } : x)) }));
        const cell = `${sn(dx)},${sn(dy)}`;
        if (snap >= 8 && cell !== lastCell) {
          lastCell = cell;
          snd("tick", 0.5);
        }
      },
      () => moved && snd("drop"),
    );
  };

  // ---- wiring --------------------------------------------------------------
  const startLink = (e: React.PointerEvent, node: string, side: "in" | "out", port: number) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    let fixed: PortRef = { node, port, side };
    let marked = false;
    if (side === "in") {
      const w = h.ref.current.wires.find((x) => x.to === node && x.toPort === port);
      if (w) {
        h.mark();
        marked = true;
        h.set((d) => ({ ...d, wires: d.wires.filter((x) => x.id !== w.id) }));
        fixed = { node: w.from, port: w.fromPort, side: "out" };
        snd("tap");
      }
    }
    const at = (cx: number, cy: number) => {
      const p = cam.toWorld(cx, cy);
      const near = nearestPort(h.ref.current, p.x, p.y);
      return { ...p, hover: near && (near.node !== fixed.node || near.side !== fixed.side || near.port !== fixed.port) ? near : null };
    };
    setLink({ fixed, ...at(e.clientX, e.clientY) });
    track(
      (m) => setLink({ fixed, ...at(m.clientX, m.clientY) }),
      (u, cancelled) => {
        const { hover } = at(u.clientX, u.clientY);
        setLink(null);
        const d = h.ref.current;
        if (!cancelled && hover) {
          if (canConnect(d, fixed, hover)) {
            const [o, i] = fixed.side === "out" ? [fixed, hover] : [hover, fixed];
            if (!marked) h.mark();
            h.set((dd) => ({ ...dd, wires: [...dd.wires.filter((w) => !(w.to === i.node && w.toPort === i.port)), { id: nid("w"), from: o.node, fromPort: o.port, to: i.node, toPort: i.port }] }));
            snd("pop");
            setStatus("Connected");
          } else {
            setShake(hover.node);
            snd("error");
            setStatus("Those ports are not compatible");
          }
        } else if (marked) {
          snd("delete");
          setStatus("Disconnected");
        }
      },
    );
  };

  // ---- editing helpers -----------------------------------------------------
  const patch = (id: string, data: Partial<NodeData>) => h.edit((d) => ({ ...d, nodes: d.nodes.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...data } } : n)) }));
  const remove = () => {
    if (selWire) {
      h.commit((d) => ({ ...d, wires: d.wires.filter((w) => w.id !== selWire) }));
      setSelWire(null);
      snd("delete");
    } else if (sel.length) {
      h.commit((d) => ({ nodes: d.nodes.filter((n) => !sel.includes(n.id)), wires: d.wires.filter((w) => !sel.includes(w.from) && !sel.includes(w.to)) }));
      setStatus(`${sel.length} node${sel.length > 1 ? "s" : ""} removed`);
      setSel([]);
      snd("delete");
    }
  };
  const duplicate = () => {
    const d = h.ref.current;
    const pick = d.nodes.filter((n) => sel.includes(n.id));
    if (!pick.length) return;
    const map = new Map(pick.map((n) => [n.id, nid("n")]));
    h.commit({
      nodes: [...d.nodes, ...pick.map((n) => ({ ...n, id: map.get(n.id)!, x: n.x + 32, y: n.y + 32, data: { ...n.data } }))],
      wires: [...d.wires, ...d.wires.filter((w) => map.has(w.from) && map.has(w.to)).map((w) => ({ ...w, id: nid("w"), from: map.get(w.from)!, to: map.get(w.to)! }))],
    });
    setSel([...map.values()]);
    snd("pop");
  };
  const addNode = (kind: NodeKind) => {
    const c = cam.toWorld(cam.box.current!.getBoundingClientRect().left + cam.size.w / 2, cam.box.current!.getBoundingClientRect().top + cam.size.h / 2);
    const data: NodeData = kind === "slider" ? { label: "Number", v: 50, min: 0, max: 100, step: 1 } : kind === "text" ? { s: "Hello" } : kind === "math" ? { op: "add" } : kind === "case" ? { op: "upper" } : {};
    const id = nid("n");
    const offset = (doc.nodes.length % 5) * 24;
    h.commit((d) => ({ ...d, nodes: [...d.nodes, { id, kind, data, x: sn(c.x - SPEC[kind].w / 2 + offset), y: sn(c.y - 60 + offset) }] }));
    setSel([id]);
    setMenu(false);
    snd("pop");
    setStatus(`${SPEC[kind].title} node added`);
  };
  const autoLayout = () => {
    const d = h.ref.current;
    if (!d.nodes.length) return;
    const depth = new Map<string, number>();
    const dep = (id: string): number => {
      const known = depth.get(id);
      if (known !== undefined) return known;
      depth.set(id, 0);
      const ins = d.wires.filter((w) => w.to === id);
      const v = ins.length ? 1 + Math.max(...ins.map((w) => dep(w.from))) : 0;
      depth.set(id, v);
      return v;
    };
    d.nodes.forEach((n) => dep(n.id));
    const cols = new Map<number, GraphNode[]>();
    d.nodes.forEach((n) => cols.set(depth.get(n.id)!, [...(cols.get(depth.get(n.id)!) ?? []), n]));
    const to = new Map<string, { x: number; y: number }>();
    const x0 = Math.min(...d.nodes.map((n) => n.x));
    const y0 = Math.min(...d.nodes.map((n) => n.y));
    [...cols.keys()].sort((a, b) => a - b).forEach((k) => {
      const list = cols.get(k)!;
      const bary = (n: GraphNode) => {
        const ys = d.wires.filter((w) => w.to === n.id).map((w) => to.get(w.from)?.y ?? 0);
        return ys.length ? ys.reduce((a, b) => a + b, 0) / ys.length : n.y;
      };
      list.sort((a, b) => bary(a) - bary(b));
      let y = y0;
      list.forEach((n) => {
        to.set(n.id, { x: x0 + k * COL, y });
        y += nodeH(n) + 28;
      });
    });
    const from = new Map(d.nodes.map((n) => [n.id, { x: n.x, y: n.y }]));
    h.mark();
    tween((t) => h.set((dd) => ({ ...dd, nodes: dd.nodes.map((n) => { const a = from.get(n.id), b = to.get(n.id); return a && b ? { ...n, x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t } : n; }) })), 560);
    cam.fit(boundsOf(d.nodes.map((n) => ({ ...n, x: to.get(n.id)!.x, y: to.get(n.id)!.y }))));
    snd("whoosh");
    setStatus("Graph laid out");
  };
  const exportJson = () => {
    download("node-graph.json", JSON.stringify(h.ref.current, null, 2), "application/json");
    snd("success");
    setStatus("Exported node-graph.json");
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (cam.keyDown(e) || isTyping(e.target)) return;
    const mod = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();
    if (mod && key === "z") {
      e.preventDefault();
      (e.shiftKey ? h.redo() : h.undo()) && snd("tap");
    } else if (mod && key === "y") {
      e.preventDefault();
      h.redo() && snd("tap");
    } else if (mod && key === "d") {
      e.preventDefault();
      duplicate();
    } else if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      remove();
    } else if (e.key === "Escape") {
      setSel([]);
      setSelWire(null);
      setMenu(false);
    } else if (e.key.startsWith("Arrow") && sel.length) {
      e.preventDefault();
      const s = (snap || 8) * (e.shiftKey ? 4 : 1);
      const dx = e.key === "ArrowLeft" ? -s : e.key === "ArrowRight" ? s : 0;
      const dy = e.key === "ArrowUp" ? -s : e.key === "ArrowDown" ? s : 0;
      h.edit((d) => ({ ...d, nodes: d.nodes.map((n) => (sel.includes(n.id) ? { ...n, x: n.x + dx, y: n.y + dy } : n)) }));
    }
  };

  const compat = (r: PortRef) => (link ? canConnect(doc, link.fixed, r) : false);
  const k = cam.cam.k;

  // ---- node body -----------------------------------------------------------
  const control = (n: GraphNode): ReactNode => {
    const base = "w-full rounded-lg border bg-background px-2 text-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";
    if (n.kind === "slider")
      return (
        <input
          data-nodrag
          type="range"
          aria-label={`${n.data.label ?? "Number"} value`}
          min={n.data.min ?? 0}
          max={n.data.max ?? 100}
          step={n.data.step ?? 1}
          value={n.data.v ?? 0}
          onChange={(e) => {
            patch(n.id, { v: Number(e.target.value) });
            snd("tick", ((n.data.v ?? 0) - (n.data.min ?? 0)) / Math.max(1, (n.data.max ?? 100) - (n.data.min ?? 0)));
          }}
          className="h-6 w-full cursor-pointer accent-primary"
        />
      );
    if (n.kind === "text") return <input data-nodrag aria-label="Text" value={n.data.s ?? ""} onChange={(e) => patch(n.id, { s: e.target.value })} className={cn(base, "h-8")} />;
    if (n.kind === "math" || n.kind === "case")
      return (
        <select data-nodrag aria-label="Operation" value={n.data.op ?? OPS[n.kind][0]} onChange={(e) => (patch(n.id, { op: e.target.value }), snd("click"))} className={cn(base, "h-8 cursor-pointer")}>
          {OPS[n.kind].map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      );
    if (n.kind === "gradient") {
      const g = ev.out(n.id, 0) as Img | undefined;
      return <div className="h-5 w-full rounded-md border" style={{ background: g ? `linear-gradient(90deg, oklch(0.8 0.13 ${g.hue}), oklch(0.55 0.22 ${g.hue + g.spread}))` : "var(--muted)" }} />;
    }
    const img = ev.input(n, 0) as Img | undefined;
    const title = ev.input(n, 1);
    const glow = clamp((ev.input(n, 2) as number | undefined) ?? 0, 0, 3);
    return (
      <div
        className="grid h-[132px] place-items-center rounded-xl border"
        style={{
          background: img ? `linear-gradient(135deg, oklch(0.8 0.13 ${img.hue}), oklch(0.5 0.23 ${img.hue + img.spread}))` : "var(--muted)",
          boxShadow: img && glow ? `0 6px ${glow * 22}px oklch(0.65 0.2 ${img.hue} / ${0.25 + glow * 0.2})` : undefined,
          transition: "box-shadow 200ms, background 200ms",
        }}
      >
        <span className="px-3 text-center text-2xl font-extrabold tracking-tight" style={{ color: "oklch(0.99 0 0)", textShadow: "0 2px 12px oklch(0 0 0 / 0.35)" }}>
          {typeof title === "string" && title ? title : "Connect a title"}
        </span>
      </div>
    );
  };

  const port = (n: GraphNode, side: "in" | "out", i: number) => {
    const spec = SPEC[n.kind][side === "in" ? "ins" : "outs"][i];
    const ref: PortRef = { node: n.id, port: i, side };
    const connected = doc.wires.some((w) => (side === "in" ? w.to === n.id && w.toPort === i : w.from === n.id && w.fromPort === i));
    const isFixed = link && link.fixed.node === n.id && link.fixed.port === i && link.fixed.side === side;
    const isHover = link?.hover && link.hover.node === n.id && link.hover.port === i && link.hover.side === side;
    const ok = link ? compat(ref) : false;
    return (
      <button
        key={side + i}
        type="button"
        data-nodrag
        aria-label={`${spec.name} ${side === "in" ? "input" : "output"} (${spec.type}); drag to connect`}
        onPointerDown={(e) => startLink(e, n.id, side, i)}
        style={{ [side === "in" ? "left" : "right"]: -8, top: ROW / 2 - 8, borderColor: TYPE_COLOR[spec.type], background: connected || isHover ? TYPE_COLOR[spec.type] : "var(--card)" }}
        className={cn(
          "absolute z-10 size-4 cursor-crosshair touch-none rounded-full border-2 transition-[transform,opacity,box-shadow] duration-150 before:absolute before:-inset-2.5 before:content-[''] hover:scale-125",
          link && !isFixed && !ok && "opacity-25",
          link && ok && "scale-125 shadow-[0_0_0_4px_color-mix(in_oklch,var(--primary)_22%,transparent)]",
          isHover && ok && "scale-150",
          FOCUS,
        )}
      />
    );
  };

  const items = doc.nodes.map((n) => ({ x: n.x, y: n.y, w: SPEC[n.kind].w, h: nodeH(n), c: n.kind === "result" ? "var(--chart-4)" : undefined }));

  return (
    <div
      role="application"
      aria-label="Node editor"
      tabIndex={0}
      onKeyDown={onKeyDown}
      onKeyUp={cam.keyUp}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && cam.releaseSpace()}
      className={cn("@container relative h-full w-full select-none overflow-hidden bg-background outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/40", className)}
    >
      <div
        ref={cam.box}
        dir="ltr"
        {...cam.gesture}
        onPointerDown={(e) => {
          if (e.button !== 0 || e.target !== e.currentTarget) return;
          e.currentTarget.parentElement?.focus();
          setSel([]);
          setSelWire(null);
          setMenu(false);
          cam.beginPan(e);
        }}
        className={cn("absolute inset-0 touch-none", cam.panning ? "cursor-grabbing" : cam.space ? "cursor-grab" : "cursor-default")}
      >
        <div aria-hidden className="pointer-events-none absolute inset-0" style={dotGrid(cam.cam)} />
        <div className="absolute start-0 top-0 origin-top-left" style={{ transform: `translate(${cam.cam.x}px, ${cam.cam.y}px) scale(${k})` }}>
          <svg className="pointer-events-none absolute start-0 top-0 overflow-visible" width={1} height={1} aria-hidden>
            {doc.wires.map((w) => {
              const a = doc.nodes.find((n) => n.id === w.from);
              const b = doc.nodes.find((n) => n.id === w.to);
              if (!a || !b) return null;
              const d = curve(portPos(a, "out", w.fromPort), portPos(b, "in", w.toPort), tension);
              const color = TYPE_COLOR[SPEC[a.kind].outs[w.fromPort].type];
              const on = selWire === w.id;
              return (
                <g key={w.id}>
                  <motion.path d={d} fill="none" stroke={color} strokeWidth={on ? 4.5 : 2.5} strokeLinecap="round" initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 0.95 }} transition={{ duration: 0.55, ease: "easeOut" }} />
                  <path
                    d={d}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={16}
                    style={{ pointerEvents: "stroke", cursor: "pointer" }}
                    onPointerDown={(e) => {
                      if (e.button !== 0) return;
                      e.stopPropagation();
                      cam.box.current?.parentElement?.focus();
                      setSelWire(w.id);
                      setSel([]);
                      snd("select");
                    }}
                  />
                </g>
              );
            })}
            {link && (() => {
              const n = doc.nodes.find((x) => x.id === link.fixed.node);
              if (!n) return null;
              const a = portPos(n, link.fixed.side, link.fixed.port);
              const target = link.hover ? (() => { const hn = doc.nodes.find((x) => x.id === link.hover!.node); return hn ? portPos(hn, link.hover!.side, link.hover!.port) : { x: link.x, y: link.y }; })() : { x: link.x, y: link.y };
              const [p, q] = link.fixed.side === "out" ? [a, target] : [target, a];
              const bad = link.hover && !compat(link.hover);
              return <path d={curve(p, q, tension)} fill="none" stroke={bad ? "var(--destructive)" : TYPE_COLOR[portType(doc, link.fixed) ?? "number"]} strokeWidth={3} strokeDasharray="2 7" strokeLinecap="round" />;
            })()}
          </svg>
          {doc.nodes.map((n, idx) => {
            const spec = SPEC[n.kind];
            const rows = Math.max(1, spec.ins.length, spec.outs.length);
            const on = sel.includes(n.id);
            const Icon = spec.icon;
            return (
              <motion.div
                key={n.id}
                role="group"
                aria-label={`${n.data.label ?? spec.title} node`}
                tabIndex={0}
                onFocus={() => !sel.includes(n.id) && setSel([n.id])}
                onPointerDown={(e) => startNode(e, n)}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1, x: shake === n.id ? [0, -7, 7, -5, 5, 0] : 0 }}
                transition={shake === n.id ? { duration: 0.4 } : { type: "spring", stiffness: 320, damping: 26, delay: idx * 0.035 }}
                style={{ left: n.x, top: n.y, width: spec.w }}
                className={cn("absolute rounded-xl border bg-card shadow-card outline-none transition-shadow", on && "border-primary shadow-raised ring-2 ring-primary/60", shake === n.id && "border-destructive ring-2 ring-destructive/50", FOCUS)}
              >
                <div style={{ height: HEAD }} className="flex cursor-grab items-center gap-2 rounded-t-xl border-b bg-muted/60 px-3 text-xs font-semibold active:cursor-grabbing">
                  <span className="flex size-5 items-center justify-center rounded-md bg-accent text-accent-foreground">
                    <Icon className="size-3" />
                  </span>
                  <span className="truncate">{n.data.label ?? spec.title}</span>
                </div>
                {Array.from({ length: rows }, (_, i) => {
                  const o = spec.outs[i];
                  const v = o ? ev.out(n.id, i) : undefined;
                  return (
                    <div key={i} style={{ height: ROW }} className="relative flex items-center justify-between gap-2 px-4 text-[11px] text-muted-foreground">
                      <span>{spec.ins[i]?.name}</span>
                      <span className="flex items-center gap-1.5">
                        {typeof v === "number" && <span className="font-medium tabular-nums text-foreground">{fmt(v)}</span>}
                        {o?.name}
                      </span>
                      {spec.ins[i] && port(n, "in", i)}
                      {o && port(n, "out", i)}
                    </div>
                  );
                })}
                <div style={{ minHeight: spec.extra }} className="flex items-center px-3 pb-3 pt-1">
                  <div className="w-full">{control(n)}</div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      <Hint>Drag between same-coloured ports · Delete removes · Ctrl+D duplicates</Hint>
      {minimap && doc.nodes.length > 0 && <Minimap items={items} cam={cam.cam} size={cam.size} onGo={(x, y) => cam.setCam({ ...cam.camRef.current, x: cam.size.w / 2 - x * k, y: cam.size.h / 2 - y * k })} />}

      <AnimatePresence>
        {menu && (
          <motion.div
            role="menu"
            aria-label="Add a node"
            initial={{ opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ type: "spring", stiffness: 420, damping: 30 }}
            className={cn(GLASS, "absolute inset-x-3 bottom-[4.5rem] z-20 mx-auto grid w-fit max-w-[calc(100%-1.5rem)] grid-cols-2 gap-0.5 p-1 @md:grid-cols-3")}
          >
            {MENU.map(({ kind, icon: I, hint }) => (
              <button key={kind} type="button" role="menuitem" onClick={() => addNode(kind)} className={cn("flex min-h-10 items-center gap-2 rounded-xl px-3 py-2 text-start text-xs transition-colors hover:bg-muted", FOCUS)}>
                <I className="size-4 shrink-0 text-muted-foreground" />
                <span>
                  <span className="block font-medium">{SPEC[kind].title}</span>
                  <span className="hidden text-[10px] text-muted-foreground @md:block">{hint}</span>
                </span>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      <Dock label="Node editor tools">
        <Btn label="Add node" active={menu} onClick={() => (setMenu((m) => !m), snd(menu ? "close" : "open"))}>
          <Plus className="size-4" />
        </Btn>
        <Btn label="Auto-layout" onClick={autoLayout}>
          <Network className="size-4" />
        </Btn>
        <Btn label="Delete selection" disabled={!sel.length && !selWire} onClick={remove} className="@max-sm:hidden">
          <Trash className="size-4" />
        </Btn>
        <Sep />
        <HistoryButtons h={h} onSound={snd} />
        <Sep />
        <ZoomButtons k={k} onIn={() => cam.zoomStep(1.25)} onOut={() => cam.zoomStep(0.8)} onFit={() => cam.fit()} onReset={() => cam.zoomStep(1, 1)} />
        <Sep />
        <Btn label="Export JSON" onClick={exportJson}>
          <Download className="size-4" />
        </Btn>
      </Dock>
      <p className="sr-only" role="status" aria-live="polite">
        {status}
      </p>
    </div>
  );
}

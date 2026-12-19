// Vector pen: draw and edit bezier paths the way a design tool does. With the pen, click to drop
// a corner anchor, or click and drag to pull out smooth bezier handles; click the first anchor to close
// the shape, Enter or Escape to leave it open. With the select tool, drag anchors and handles (Alt
// breaks a handle into a corner), double-click an anchor to toggle corner and smooth, double-click a
// segment to insert a point, Delete removes. Optional grid snapping, a fill / stroke style popover and
// a live path `d` readout you can copy, plus SVG export. Wheel pans, ctrl/cmd+wheel or a pinch zooms,
// space+drag pans. Keys: P pen, V select, H hand, G grid snap, C convert anchor, arrows nudge (shift =
// 10), ctrl+D duplicate, ctrl+Z / ctrl+shift+Z undo / redo. Everything is keyboard reachable and
// announced in a live region.

import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode, type RefObject } from "react";
import { animate, motion, AnimatePresence } from "motion/react";
import { Check, Copy, Download, Grid3x3, Hand, Maximize, Minus, MousePointer2, PenTool, Plus, Redo2, Spline, Trash, Undo2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { playSound, type SoundName } from "@/lib/sound";


// ---- shared helpers (kept inline so this file stays copy-paste) ---------------
export type Vec = { x: number; y: number };

const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const prefersReduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function useSfx(sound: boolean) {
  return useCallback(
    (name: SoundName, value?: number) => {
      if (sound) playSound(name, value);
    },
    [sound],
  );
}


const uid = () => Math.random().toString(36).slice(2, 9);

function saveFile(name: string, data: BlobPart | Blob, type: string) {
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}


/** True when the key event comes from a field where typing (or Space/Enter on a button) must win. */
function fromField(e: { target: EventTarget | null }) {
  return e.target instanceof HTMLElement && !!e.target.closest("input,textarea,select,button,[contenteditable=true]");
}


/** Frosted floating surface used by every toolbar. */
const GLASS = "rounded-2xl border bg-popover/80 shadow-raised backdrop-blur-md";


function TBtn({
  label, active, disabled, onClick, children, className,
}: { label: string; active?: boolean; disabled?: boolean; onClick?: () => void; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "relative flex size-10 shrink-0 touch-manipulation select-none items-center justify-center rounded-xl text-muted-foreground transition-[background-color,color,transform] duration-150 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-90 disabled:pointer-events-none disabled:opacity-35 @max-[480px]:size-9",
        active && "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground",
        className,
      )}
    >
      {children}
    </button>
  );
}

function Sep() {
  return <span aria-hidden className="mx-1 h-5 w-px shrink-0 bg-border" />;
}

/** Polite live region so screen readers hear what a pointer-only action did. */
function Live({ text }: { text: string }) {
  return <p role="status" aria-live="polite" className="sr-only">{text}</p>;
}

export type View = { x: number; y: number; k: number };
export type Rect = { x: number; y: number; w: number; h: number };

function useSize(ref: RefObject<HTMLElement | null>) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => setSize((s) => (s.w === el.clientWidth && s.h === el.clientHeight ? s : { w: el.clientWidth, h: el.clientHeight }));
    const ro = new ResizeObserver(read);
    ro.observe(el);
    read();
    return () => ro.disconnect();
  }, [ref]);
  return size;
}

/**
 * Pan and zoom for a canvas element: ctrl/cmd+wheel (or a trackpad pinch) zooms to the cursor, plain
 * wheel pans, space+drag / middle button / the hand tool pans, two fingers pinch and pan.
 * `down/move/up` return true when they consumed the event, so the active tool can ignore it.
 */
function useViewport(ref: RefObject<HTMLElement | null>, o: { min?: number; max?: number; onPinchStart?: () => void } = {}) {
  const min = o.min ?? 0.15;
  const max = o.max ?? 5;
  const size = useSize(ref);
  const [view, setView] = useState<View>({ x: 0, y: 0, k: 1 });
  const vr = useRef(view);
  const [grab, setGrab] = useState(false);
  const anim = useRef<{ stop: () => void } | null>(null);
  const space = useRef(false);
  const pts = useRef(new Map<number, Vec>());
  const pinch = useRef<{ d: number; k: number; wx: number; wy: number } | null>(null);
  const pan = useRef<{ id: number; sx: number; sy: number; vx: number; vy: number } | null>(null);
  const settling = useRef(false);
  const onPinch = useRef(o.onPinchStart);
  onPinch.current = o.onPinchStart;

  const put = useCallback((v: View) => {
    vr.current = v;
    setView(v);
  }, []);
  const local = useCallback((cx: number, cy: number): Vec => {
    const r = ref.current?.getBoundingClientRect();
    return { x: cx - (r?.left ?? 0), y: cy - (r?.top ?? 0) };
  }, [ref]);
  const toWorld = useCallback((cx: number, cy: number): Vec => {
    const p = local(cx, cy);
    const v = vr.current;
    return { x: (p.x - v.x) / v.k, y: (p.y - v.y) / v.k };
  }, [local]);
  const zoomAt = useCallback((sx: number, sy: number, k: number) => {
    const v = vr.current;
    const nk = clamp(k, min, max);
    put({ k: nk, x: sx - (sx - v.x) * (nk / v.k), y: sy - (sy - v.y) * (nk / v.k) });
  }, [min, max, put]);

  const glideTo = useCallback((t: View, instant?: boolean) => {
    anim.current?.stop();
    const f = vr.current;
    if (instant || prefersReduced()) return put(t);
    anim.current = animate(0, 1, {
      type: "spring", stiffness: 190, damping: 26,
      onUpdate: (p) => put({ x: f.x + (t.x - f.x) * p, y: f.y + (t.y - f.y) * p, k: f.k * Math.pow(t.k / f.k, p) }),
    });
  }, [put]);
  const zoomStep = useCallback((factor: number) => {
    const el = ref.current;
    if (!el) return;
    const v = vr.current;
    const nk = clamp(v.k * factor, min, max);
    const cx = el.clientWidth / 2;
    const cy = el.clientHeight / 2;
    glideTo({ k: nk, x: cx - (cx - v.x) * (nk / v.k), y: cy - (cy - v.y) * (nk / v.k) });
  }, [ref, min, max, glideTo]);
  const fit = useCallback((r: Rect, pad = 56, instant?: boolean) => {
    const el = ref.current;
    if (!el || !el.clientWidth) return;
    const k = clamp(Math.min((el.clientWidth - pad * 2) / Math.max(r.w, 1), (el.clientHeight - pad * 2) / Math.max(r.h, 1)), min, max);
    glideTo({ k, x: el.clientWidth / 2 - (r.x + r.w / 2) * k, y: el.clientHeight / 2 - (r.y + r.h / 2) * k }, instant);
  }, [ref, min, max, glideTo]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      anim.current?.stop();
      const v = vr.current;
      if (e.ctrlKey || e.metaKey) {
        const p = local(e.clientX, e.clientY);
        zoomAt(p.x, p.y, v.k * Math.exp(-e.deltaY * (e.deltaMode === 0 ? 0.01 : 0.3)));
      } else put({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY });
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", wheel);
      anim.current?.stop();
    };
  }, [ref, local, zoomAt, put]);

  const down = (e: ReactPointerEvent, forcePan?: boolean): boolean => {
    anim.current?.stop();
    if (e.pointerType === "touch") {
      pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.current.size >= 2) {
        const [a, b] = [...pts.current.values()];
        const c = local((a.x + b.x) / 2, (a.y + b.y) / 2);
        const v = vr.current;
        pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, k: v.k, wx: (c.x - v.x) / v.k, wy: (c.y - v.y) / v.k };
        pan.current = null;
        settling.current = true;
        onPinch.current?.();
        return true;
      }
    }
    if (settling.current) return true;
    if (e.button === 1 || (e.button === 0 && (space.current || forcePan))) {
      e.preventDefault();
      (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
      pan.current = { id: e.pointerId, sx: e.clientX, sy: e.clientY, vx: vr.current.x, vy: vr.current.y };
      return true;
    }
    return false;
  };
  const move = (e: ReactPointerEvent): boolean => {
    if (pts.current.has(e.pointerId)) pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch.current && pts.current.size >= 2) {
      const [a, b] = [...pts.current.values()];
      const c = local((a.x + b.x) / 2, (a.y + b.y) / 2);
      const pc = pinch.current;
      const k = clamp((pc.k * (Math.hypot(a.x - b.x, a.y - b.y) || 1)) / pc.d, min, max);
      put({ k, x: c.x - pc.wx * k, y: c.y - pc.wy * k });
      return true;
    }
    const p = pan.current;
    if (p && p.id === e.pointerId) {
      put({ ...vr.current, x: p.vx + e.clientX - p.sx, y: p.vy + e.clientY - p.sy });
      return true;
    }
    return settling.current;
  };
  const up = (e: ReactPointerEvent): boolean => {
    pts.current.delete(e.pointerId);
    if (pts.current.size < 2) {
      // Lifting either finger ends the pinch; never let the survivor resume the old pan start.
      if (pinch.current) pan.current = null;
      pinch.current = null;
    }
    if (pts.current.size === 0) {
      const was = settling.current;
      settling.current = false;
      if (was) return true;
    }
    if (pan.current?.id === e.pointerId) {
      pan.current = null;
      return true;
    }
    return settling.current;
  };
  const releaseSpace = useCallback(() => {
    space.current = false;
    setGrab(false);
  }, []);
  useEffect(() => {
    window.addEventListener("blur", releaseSpace);
    return () => {
      window.removeEventListener("blur", releaseSpace);
      space.current = false;
    };
  }, [releaseSpace]);
  /** Space toggles hand-panning; returns true when it took the key. */
  const key = (e: { code: string; target: EventTarget | null; preventDefault: () => void }, isDown: boolean) => {
    if (e.code !== "Space") return false;
    // A press inside a field belongs to the field, but a release must still clear the pan state.
    if (isDown && fromField(e)) return false;
    e.preventDefault();
    space.current = isDown;
    setGrab(isDown);
    return true;
  };

  return { view, vr, size, grab, put, toWorld, local, zoomAt, zoomStep, glideTo, fit, down, move, up, key, releaseSpace };
}

function ZoomBar({ k, onIn, onOut, onFit, onReset, className }: { k: number; onIn: () => void; onOut: () => void; onFit: () => void; onReset: () => void; className?: string }) {
  return (
    <div className={cn(GLASS, "flex items-center p-1", className)}>
      <TBtn label="Zoom out" onClick={onOut}><Minus className="size-4" /></TBtn>
      <button
        type="button"
        aria-label="Reset zoom to 100%"
        title="Reset zoom"
        onClick={onReset}
        className="h-10 min-w-12 rounded-xl px-1 text-xs font-medium tabular-nums text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 @max-[480px]:h-9"
      >
        {Math.round(k * 100)}%
      </button>
      <TBtn label="Zoom in" onClick={onIn}><Plus className="size-4" /></TBtn>
      <TBtn label="Fit to screen" onClick={onFit}><Maximize className="size-4" /></TBtn>
    </div>
  );
}

/** Snapshot undo/redo. A drag calls `mark()` once, then `live()` for every move, so it is one step. */
function useHistory<T>(initial: T) {
  const cur = useRef(initial);
  const past = useRef<T[]>([]);
  const future = useRef<T[]>([]);
  const [state, setState] = useState(initial);
  const [, bump] = useState(0);
  const apply = (v: T) => {
    cur.current = v;
    setState(v);
    bump((n) => n + 1);
  };
  return {
    state,
    ref: cur,
    canUndo: past.current.length > 0,
    canRedo: future.current.length > 0,
    set(v: T) {
      past.current.push(cur.current);
      if (past.current.length > 120) past.current.shift();
      future.current = [];
      apply(v);
    },
    mark() {
      past.current.push(cur.current);
      if (past.current.length > 120) past.current.shift();
      future.current = [];
    },
    live: apply,
    undo() {
      const p = past.current.pop();
      if (p === undefined) return false;
      future.current.push(cur.current);
      apply(p);
      return true;
    },
    redo() {
      const n = future.current.pop();
      if (n === undefined) return false;
      past.current.push(cur.current);
      apply(n);
      return true;
    },
  };
}

/** Replaces var(--token) with the computed colour so a standalone SVG/PNG keeps the theme it was drawn in. */
function resolveVars(svg: string, el: Element) {
  const cs = getComputedStyle(el);
  return svg.replace(/var\((--[\w-]+)\)/g, (_, name: string) => cs.getPropertyValue(name).trim() || "currentColor");
}


// ---- vector pen -------------------------------------------------------------------
/** An anchor with handle offsets relative to it: (ix, iy) is the incoming handle, (ox, oy) the outgoing one. */
export type PenAnchor = { x: number; y: number; ix: number; iy: number; ox: number; oy: number; smooth: boolean };
/** `fill` and `stroke` are theme token names such as "chart-1"; fill may be "none". */
export type PenPath = { id: string; closed: boolean; pts: PenAnchor[]; fill: string; stroke: string; width: number };
export type PenTool = "pen" | "select" | "hand";

export function anchor(x: number, y: number, ox = 0, oy = 0, ix = -ox, iy = -oy): PenAnchor {
  return { x, y, ix, iy, ox, oy, smooth: ox !== 0 || oy !== 0 };
}
const r1 = (n: number) => Math.round(n * 10) / 10;
/** SVG path data for a path: M, then L or C per segment, then Z when closed. */
export function pathD(p: PenPath): string {
  const n = p.pts.length;
  if (!n) return "";
  const seg = (a: PenAnchor, b: PenAnchor) =>
    !a.ox && !a.oy && !b.ix && !b.iy ? `L${r1(b.x)} ${r1(b.y)}` : `C${r1(a.x + a.ox)} ${r1(a.y + a.oy)} ${r1(b.x + b.ix)} ${r1(b.y + b.iy)} ${r1(b.x)} ${r1(b.y)}`;
  let d = `M${r1(p.pts[0].x)} ${r1(p.pts[0].y)}`;
  for (let i = 1; i < n; i++) d += seg(p.pts[i - 1], p.pts[i]);
  if (p.closed && n > 1) d += seg(p.pts[n - 1], p.pts[0]) + "Z";
  return d;
}

export type VectorPenProps = {
  defaultPaths?: PenPath[];
  onChange?: (paths: PenPath[]) => void;
  /** Grid cell size in canvas units; anchors snap to it while snapping is on. */
  grid?: number;
  defaultSnap?: boolean;
  sound?: boolean;
  className?: string;
};

const COLORS = ["foreground", "chart-1", "chart-2", "chart-3", "chart-4", "chart-5", "destructive", "success"];
const col = (c: string) => (c === "none" ? "none" : `var(--${c})`);
const lerp = (a: Vec, b: Vec, t: number): Vec => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const pop = { initial: { opacity: 0, y: 8, scale: 0.96 }, animate: { opacity: 1, y: 0, scale: 1 }, exit: { opacity: 0, y: 6, scale: 0.97 }, transition: { type: "spring", stiffness: 420, damping: 30 } } as const;

function segPoints(a: PenAnchor, b: PenAnchor): [Vec, Vec, Vec, Vec] {
  return [{ x: a.x, y: a.y }, { x: a.x + a.ox, y: a.y + a.oy }, { x: b.x + b.ix, y: b.y + b.iy }, { x: b.x, y: b.y }];
}
function bezAt([p0, p1, p2, p3]: [Vec, Vec, Vec, Vec], t: number): Vec {
  const q = lerp(lerp(p0, p1, t), lerp(p1, p2, t), t);
  const r = lerp(lerp(p1, p2, t), lerp(p2, p3, t), t);
  return lerp(q, r, t);
}
function bounds(paths: PenPath[]): Rect {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of paths) for (const a of p.pts) {
    for (const v of [{ x: a.x, y: a.y }, { x: a.x + a.ox, y: a.y + a.oy }, { x: a.x + a.ix, y: a.y + a.iy }]) {
      x0 = Math.min(x0, v.x); y0 = Math.min(y0, v.y); x1 = Math.max(x1, v.x); y1 = Math.max(y1, v.y);
    }
  }
  return Number.isFinite(x0) ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : { x: 0, y: 0, w: 800, h: 520 };
}

/** Split the segment a to b at t (de Casteljau), returning the new anchor and the two re-handled neighbours. */
function splitAt(a: PenAnchor, b: PenAnchor, t: number): [PenAnchor, PenAnchor, PenAnchor] {
  const [p0, p1, p2, p3] = segPoints(a, b);
  const q0 = lerp(p0, p1, t), q1 = lerp(p1, p2, t), q2 = lerp(p2, p3, t);
  const r0 = lerp(q0, q1, t), r1v = lerp(q1, q2, t);
  const s = lerp(r0, r1v, t);
  const straight = !a.ox && !a.oy && !b.ix && !b.iy;
  const mid: PenAnchor = straight ? { x: s.x, y: s.y, ix: 0, iy: 0, ox: 0, oy: 0, smooth: false } : { x: s.x, y: s.y, ix: r0.x - s.x, iy: r0.y - s.y, ox: r1v.x - s.x, oy: r1v.y - s.y, smooth: true };
  return [straight ? a : { ...a, ox: q0.x - p0.x, oy: q0.y - p0.y }, mid, straight ? b : { ...b, ix: q2.x - p3.x, iy: q2.y - p3.y }];
}

/** Gives a corner anchor smooth handles aimed along its neighbours. */
function smoothen(pts: PenAnchor[], i: number, closed: boolean): PenAnchor {
  const a = pts[i];
  const prev = pts[i - 1] ?? (closed ? pts[pts.length - 1] : undefined);
  const next = pts[i + 1] ?? (closed ? pts[0] : undefined);
  const from = prev ?? a;
  const to = next ?? a;
  let dx = to.x - from.x;
  let dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  dx /= len;
  dy /= len;
  const lo = next ? Math.hypot(next.x - a.x, next.y - a.y) / 3 : Math.hypot(a.x - from.x, a.y - from.y) / 3;
  const li = prev ? Math.hypot(a.x - prev.x, a.y - prev.y) / 3 : lo;
  return { ...a, smooth: true, ox: dx * lo, oy: dy * lo, ix: -dx * li, iy: -dy * li };
}

const TOOLS: { id: PenTool; label: string; key: string; icon: ReactNode }[] = [
  { id: "pen", label: "Pen (P)", key: "p", icon: <PenTool className="size-[18px]" /> },
  { id: "select", label: "Select and edit (V)", key: "v", icon: <MousePointer2 className="size-[18px]" /> },
  { id: "hand", label: "Hand (H)", key: "h", icon: <Hand className="size-[18px]" /> },
];

type Drag = { id: number; kind: "pull" | "anchor" | "handle" | "path"; pid: string; idx: number; side?: "in" | "out"; start: Vec; orig: PenPath; marked: boolean; cell: string };

export function VectorPen({ defaultPaths = [], onChange, grid = 20, defaultSnap = true, sound = true, className }: VectorPenProps) {
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const h = useHistory<PenPath[]>(defaultPaths);
  const sfx = useSfx(sound);
  const gridId = `vp-grid-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const downTarget = useRef<Element | null>(null);
  const copyTimer = useRef(0);
  const [tool, setTool] = useState<PenTool>(defaultPaths.length ? "select" : "pen");
  const [snap, setSnap] = useState(defaultSnap);
  const [selP, setSelP] = useState<string | null>(defaultPaths[0]?.id ?? null);
  const [selA, setSelA] = useState<number | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const [hover, setHover] = useState<Vec | null>(null);
  const [style, setStyle] = useState({ fill: "chart-1", stroke: "foreground", width: 3 });
  const [panel, setPanel] = useState(false);
  const [copied, setCopied] = useState(false);
  const [msg, setMsg] = useState("");
  const drag = useRef<Drag | null>(null);
  const vp = useViewport(stage, { onPinchStart: () => { drag.current = null; } });
  const paths = h.state;
  const sel = paths.find((p) => p.id === selP) ?? null;
  const shown = sel ?? paths[paths.length - 1] ?? null;

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    onChangeRef.current?.(paths);
  }, [paths]);
  useEffect(() => () => window.clearTimeout(copyTimer.current), []);

  const fitAll = useCallback(() => vp.fit(bounds(h.ref.current), 64), [vp.fit]); // eslint-disable-line react-hooks/exhaustive-deps
  const fitted = useRef(false);
  useEffect(() => {
    if (fitted.current || !vp.size.w) return;
    fitted.current = true;
    vp.fit(bounds(h.ref.current), 64, true);
  }, [vp.size.w]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!panel) return;
    const away = (e: PointerEvent) => {
      if (!(e.target instanceof Element) || !e.target.closest("[data-vp-panel]")) setPanel(false);
    };
    window.addEventListener("pointerdown", away);
    return () => window.removeEventListener("pointerdown", away);
  }, [panel]);

  const hasGrid = Number.isFinite(grid) && grid > 0;
  const sn = (v: number) => (snap && hasGrid ? Math.round(v / grid) * grid : v);
  const edit = (pid: string, fn: (p: PenPath) => PenPath, record = false) => {
    const next = h.ref.current.map((p) => (p.id === pid ? fn(p) : p));
    if (record) h.set(next);
    else h.live(next);
  };
  const pick = (t: PenTool) => {
    setTool(t);
    setActive(null);
    setHover(null);
    setPanel(false);
    sfx("select");
  };
  const finish = () => {
    if (!active) return;
    const cur = h.ref.current.find((p) => p.id === active);
    if (cur) {
      // A double-click also places two points on the same spot; collapse the duplicate.
      const pts = [...cur.pts];
      while (pts.length > 1) {
        const a = pts[pts.length - 1];
        const b = pts[pts.length - 2];
        if (Math.hypot(a.x - b.x, a.y - b.y) < 0.01) pts.pop();
        else break;
      }
      if (pts.length <= 1) {
        h.live(h.ref.current.filter((p) => p.id !== active));
        setSelP(null);
        setSelA(null);
      } else if (pts.length !== cur.pts.length) {
        h.live(h.ref.current.map((p) => (p.id === active ? { ...p, pts } : p)));
        setSelA((i) => (i === null ? i : Math.min(i, pts.length - 1)));
      }
    }
    setActive(null);
    setMsg("Path finished");
    sfx("release");
  };

  // ---- pointer ----
  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    root.current?.focus({ preventScroll: true });
    setPanel(false);
    if (vp.down(e, tool === "hand")) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const raw = vp.toWorld(e.clientX, e.clientY);
    const el = e.target as Element;
    downTarget.current = el;
    const hd = el.closest("[data-hd]");
    const an = el.closest("[data-an]");
    const pa = el.closest("[data-path]")?.getAttribute("data-path") ?? null;
    e.currentTarget.setPointerCapture(e.pointerId);
    if (tool === "pen") {
      const cur = paths.find((p) => p.id === active);
      // clicking the first anchor of an open path closes it
      if (cur && !cur.closed && cur.pts.length >= 3 && an?.getAttribute("data-pid") === cur.id && an.getAttribute("data-an") === "0") {
        h.set(paths.map((p) => (p.id === cur.id ? { ...p, closed: true } : p)));
        setActive(null);
        setSelA(null);
        sfx("success");
        setMsg("Path closed");
        return;
      }
      const pt = { x: sn(raw.x), y: sn(raw.y) };
      const a = anchor(pt.x, pt.y);
      h.mark();
      let pid: string;
      let idx: number;
      let orig: PenPath;
      if (cur && !cur.closed) {
        pid = cur.id;
        idx = cur.pts.length;
        orig = { ...cur, pts: [...cur.pts, a] };
        h.live(paths.map((p) => (p.id === pid ? orig : p)));
      } else {
        pid = uid();
        idx = 0;
        orig = { id: pid, closed: false, pts: [a], fill: style.fill, stroke: style.stroke, width: style.width };
        h.live([...paths, orig]);
        setActive(pid);
      }
      setSelP(pid);
      setSelA(idx);
      sfx("pop");
      drag.current = { id: e.pointerId, kind: "pull", pid, idx, start: pt, orig, marked: true, cell: "" };
      return;
    }
    if (tool === "hand") return;
    // select tool
    if (hd && sel && selA !== null) {
      drag.current = { id: e.pointerId, kind: "handle", pid: sel.id, idx: selA, side: hd.getAttribute("data-hd") as "in" | "out", start: raw, orig: sel, marked: false, cell: "" };
    } else if (an) {
      const pid = an.getAttribute("data-pid") ?? "";
      const idx = Number(an.getAttribute("data-an"));
      const p = paths.find((x) => x.id === pid);
      if (!p) return;
      setSelP(pid);
      setSelA(idx);
      sfx("select");
      drag.current = { id: e.pointerId, kind: "anchor", pid, idx, start: raw, orig: p, marked: false, cell: "" };
    } else if (pa) {
      const p = paths.find((x) => x.id === pa);
      if (!p) return;
      if (selP !== pa) sfx("select");
      setSelP(pa);
      setSelA(null);
      drag.current = { id: e.pointerId, kind: "path", pid: pa, idx: 0, start: raw, orig: p, marked: false, cell: "" };
    } else {
      setSelP(null);
      setSelA(null);
    }
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (vp.move(e)) return;
    const raw = vp.toWorld(e.clientX, e.clientY);
    const d = drag.current;
    if (!d || d.id !== e.pointerId) {
      setHover(tool === "pen" && e.pointerType !== "touch" ? { x: sn(raw.x), y: sn(raw.y) } : null);
      return;
    }
    const k = vp.vr.current.k;
    if (d.kind === "pull") {
      const cur = h.ref.current.find((p) => p.id === d.pid);
      const a = cur?.pts[d.idx];
      if (!cur || !a) return;
      const vx = raw.x - a.x;
      const vy = raw.y - a.y;
      if (Math.hypot(vx, vy) * k < 4) return;
      edit(d.pid, (p) => ({ ...p, pts: p.pts.map((q, i) => (i === d.idx ? { ...q, ox: vx, oy: vy, ix: -vx, iy: -vy, smooth: true } : q)) }));
      return;
    }
    const dx = raw.x - d.start.x;
    const dy = raw.y - d.start.y;
    if (!d.marked) {
      if (Math.hypot(dx, dy) * k < 3) return;
      h.mark();
      d.marked = true;
    }
    if (d.kind === "path") {
      const a0 = d.orig.pts[0];
      const sx = sn(a0.x + dx) - a0.x;
      const sy = sn(a0.y + dy) - a0.y;
      edit(d.pid, (p) => ({ ...p, pts: d.orig.pts.map((q) => ({ ...q, x: q.x + sx, y: q.y + sy })) }));
    } else if (d.kind === "anchor") {
      const o = d.orig.pts[d.idx];
      const nx = sn(o.x + dx);
      const ny = sn(o.y + dy);
      const cell = `${nx},${ny}`;
      if (snap && cell !== d.cell) {
        if (d.cell) sfx("tick", clamp(nx / 1000, 0, 1));
        d.cell = cell;
      }
      edit(d.pid, (p) => ({ ...p, pts: p.pts.map((q, i) => (i === d.idx ? { ...q, x: nx, y: ny } : q)) }));
    } else {
      const cur = h.ref.current.find((p) => p.id === d.pid);
      const a = cur?.pts[d.idx];
      if (!cur || !a) return;
      const vx = raw.x - a.x;
      const vy = raw.y - a.y;
      const side = d.side ?? "out";
      const oa = d.orig.pts[d.idx];
      edit(d.pid, (p) => ({
        ...p,
        pts: p.pts.map((q, i) => {
          if (i !== d.idx) return q;
          if (e.altKey || !q.smooth) {
            const brk = e.altKey ? { smooth: false } : {};
            return side === "out" ? { ...q, ox: vx, oy: vy, ...brk } : { ...q, ix: vx, iy: vy, ...brk };
          }
          const len = Math.hypot(vx, vy) || 1;
          const oppLen = Math.hypot(side === "out" ? oa.ix : oa.ox, side === "out" ? oa.iy : oa.oy) || len;
          const ox = (-vx / len) * oppLen;
          const oy = (-vy / len) * oppLen;
          return side === "out" ? { ...q, ox: vx, oy: vy, ix: ox, iy: oy } : { ...q, ix: vx, iy: vy, ox, oy };
        }),
      }));
    }
  };
  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (vp.up(e)) return;
    if (drag.current?.id === e.pointerId) drag.current = null;
  };
  const onDouble = (e: ReactPointerEvent<HTMLDivElement> | React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as Element;
    // Pointer capture can retarget the browser's click/dblclick to the stage; fall back to what was under the press.
    const el = target.closest("[data-an],[data-path]") ? target : (downTarget.current ?? target);
    if (tool === "pen") return finish();
    if (tool !== "select") return;
    const an = el.closest("[data-an]");
    if (an) {
      const pid = an.getAttribute("data-pid") ?? "";
      toggleSmooth(pid, Number(an.getAttribute("data-an")));
      return;
    }
    const pid = el.closest("[data-path]")?.getAttribute("data-path");
    const p = paths.find((x) => x.id === pid);
    if (!p) return;
    const w = vp.toWorld(e.clientX, e.clientY);
    // nearest point on the outline: sample each segment
    let best = { d: Infinity, i: 0, t: 0 };
    const n = p.pts.length;
    for (let i = 0; i < (p.closed ? n : n - 1); i++) {
      const sp = segPoints(p.pts[i], p.pts[(i + 1) % n]);
      for (let s = 1; s < 32; s++) {
        const q = bezAt(sp, s / 32);
        const dd = Math.hypot(q.x - w.x, q.y - w.y);
        if (dd < best.d) best = { d: dd, i, t: s / 32 };
      }
    }
    if (best.d * vp.vr.current.k > 24) return;
    const j = (best.i + 1) % n;
    const [na, mid, nb] = splitAt(p.pts[best.i], p.pts[j], best.t);
    const pts = [...p.pts];
    pts[best.i] = na;
    pts[j] = nb;
    pts.splice(best.i + 1, 0, mid);
    edit(p.id, (q) => ({ ...q, pts }), true);
    setSelP(p.id);
    setSelA(best.i + 1);
    sfx("pop");
    setMsg("Point added");
  };

  const toggleSmooth = (pid: string, idx: number) => {
    const p = h.ref.current.find((x) => x.id === pid);
    const a = p?.pts[idx];
    if (!p || !a) return;
    edit(pid, (q) => ({ ...q, pts: q.pts.map((pt, i) => (i !== idx ? pt : pt.smooth ? { ...pt, smooth: false, ix: 0, iy: 0, ox: 0, oy: 0 } : smoothen(q.pts, idx, q.closed))) }), true);
    sfx(a.smooth ? "toggle-off" : "toggle-on");
    setMsg(a.smooth ? "Corner point" : "Smooth point");
  };
  const removeSel = () => {
    if (!sel) return;
    if (selA !== null && sel.pts.length > 2) {
      edit(sel.id, (p) => ({ ...p, pts: p.pts.filter((_, i) => i !== selA) }), true);
      setSelA(null);
      sfx("delete");
      setMsg("Point deleted");
    } else {
      h.set(paths.filter((p) => p.id !== sel.id));
      setSelP(null);
      setSelA(null);
      if (active === sel.id) setActive(null);
      sfx("delete");
      setMsg("Path deleted");
    }
  };
  const duplicate = () => {
    if (!sel) return;
    const copy: PenPath = { ...sel, id: uid(), pts: sel.pts.map((a) => ({ ...a, x: a.x + grid * 2, y: a.y + grid * 2 })) };
    h.set([...paths, copy]);
    setSelP(copy.id);
    setSelA(null);
    sfx("pop");
  };
  const nudge = (dx: number, dy: number) => {
    if (!sel) return;
    edit(sel.id, (p) => ({ ...p, pts: p.pts.map((a, i) => (selA === null || i === selA ? { ...a, x: a.x + dx, y: a.y + dy } : a)) }), true);
  };
  const undo = () => { if (h.undo()) { sfx("tick", 0.35); setMsg("Undone"); } };
  const redo = () => { if (h.redo()) { sfx("tick", 0.65); setMsg("Redone"); } };

  const onKeyDown = (e: ReactKeyboardEvent) => {
    if (vp.key(e, true) || fromField(e)) return;
    const meta = e.ctrlKey || e.metaKey;
    const k = e.key.toLowerCase();
    const step = e.shiftKey ? 10 : 1;
    if (meta && k === "z") {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
    } else if (meta && k === "y") {
      e.preventDefault();
      redo();
    } else if (meta && k === "d") {
      e.preventDefault();
      duplicate();
    } else if (meta || e.altKey) return;
    else if (TOOLS.some((t) => t.key === k)) pick(TOOLS.find((t) => t.key === k)!.id);
    else if (k === "g") {
      setSnap((s) => !s);
      sfx("tick", 0.5);
    } else if (k === "c" && sel && selA !== null) toggleSmooth(sel.id, selA);
    else if (k === "delete" || k === "backspace") {
      e.preventDefault();
      removeSel();
    } else if (k === "escape" || k === "enter") {
      if (active) finish();
      else {
        setSelP(null);
        setSelA(null);
      }
    } else if (k.startsWith("arrow") && sel) {
      e.preventDefault();
      nudge(k === "arrowleft" ? -step : k === "arrowright" ? step : 0, k === "arrowup" ? -step : k === "arrowdown" ? step : 0);
    } else if (k === "+" || k === "=") {
      e.preventDefault();
      vp.zoomStep(1.25);
    } else if (k === "-") {
      e.preventDefault();
      vp.zoomStep(0.8);
    } else if (k === "0") {
      e.preventDefault();
      fitAll();
    }
  };

  const d = shown ? pathD(shown) : "";
  const copyD = async () => {
    try {
      await navigator.clipboard.writeText(d);
    } catch {
      /* blocked: the text stays visible */
    }
    setCopied(true);
    sfx("success");
    setMsg("Path data copied");
    window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopied(false), 1400);
  };
  const exportSvg = () => {
    const b = bounds(paths);
    const pad = 24;
    const body = paths
      .map((p) => `<path d="${pathD(p)}" fill="${p.closed ? col(p.fill) : "none"}" stroke="${col(p.stroke)}" stroke-width="${p.width}" stroke-linejoin="round" stroke-linecap="round"/>`)
      .join("");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${r1(b.x - pad)} ${r1(b.y - pad)} ${r1(b.w + pad * 2)} ${r1(b.h + pad * 2)}">${body}</svg>`;
    saveFile("paths.svg", resolveSvg(svg), "image/svg+xml");
    sfx("success");
    setMsg("Exported paths.svg");
  };
  const resolveSvg = (s: string) => resolveVars(s, root.current ?? document.body);

  const apply = (patch: Partial<{ fill: string; stroke: string; width: number }>) => {
    setStyle((s) => ({ ...s, ...patch }));
    if (sel) edit(sel.id, (p) => ({ ...p, ...patch }), true);
    sfx("tick", 0.55);
  };
  const shownStyle = sel ?? style;

  const { x, y, k } = vp.view;
  const hs = 5.5 / k;
  const a = sel && selA !== null ? sel.pts[selA] : null;
  const act = paths.find((p) => p.id === active);
  const last = act && !act.closed ? act.pts[act.pts.length - 1] : null;
  const rubber = last && hover ? (last.ox || last.oy ? `M${last.x} ${last.y}C${last.x + last.ox} ${last.y + last.oy} ${hover.x} ${hover.y} ${hover.x} ${hover.y}` : `M${last.x} ${last.y}L${hover.x} ${hover.y}`) : "";
  const gridPx = hasGrid ? grid * k : 0;
  const showGrid = hasGrid && gridPx > 7;
  const cursor = tool === "hand" || vp.grab ? "cursor-grab active:cursor-grabbing" : tool === "pen" ? "cursor-crosshair" : "cursor-default";

  return (
    <div
      ref={root}
      tabIndex={0}
      role="application"
      aria-label="Vector pen. P for pen, V to edit points, G toggles grid snapping."
      onKeyDown={onKeyDown}
      onKeyUp={(e) => void vp.key(e, false)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) vp.releaseSpace();
      }}
      className={cn("@container relative h-full w-full overflow-hidden bg-card outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50", className)}
    >
      <div ref={stage} dir="ltr" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onDoubleClick={onDouble} onPointerLeave={() => setHover(null)} className={cn("absolute inset-0 touch-none select-none", cursor)}>
        <svg className="size-full" role="img" aria-label={`Canvas with ${paths.length} paths`}>
          <defs>
            <pattern id={gridId} width={hasGrid ? grid : 1} height={hasGrid ? grid : 1} patternUnits="userSpaceOnUse">
              <circle cx={0} cy={0} r={1.1 / Math.max(k, 0.6)} fill="var(--muted-foreground)" opacity={0.55} />
            </pattern>
          </defs>
          <g transform={`translate(${x} ${y}) scale(${k})`}>
            {snap && showGrid && <rect x={-30000} y={-30000} width={60000} height={60000} fill={`url(#${gridId})`} />}
            {paths.map((p) => {
              const dd = pathD(p);
              return (
                <g key={p.id}>
                  <path d={dd} fill={p.closed ? col(p.fill) : "none"} fillOpacity={p.closed && p.fill !== "none" ? 0.85 : 1} stroke={col(p.stroke)} strokeWidth={p.width} strokeLinejoin="round" strokeLinecap="round" />
                  <path data-path={p.id} d={dd} fill="none" stroke="transparent" strokeWidth={Math.max(p.width, 18 / k)} strokeLinejoin="round" pointerEvents={tool === "select" ? "stroke" : "none"} />
                  {p.closed && p.fill !== "none" && <path data-path={p.id} d={dd} fill="transparent" stroke="none" pointerEvents={tool === "select" ? "fill" : "none"} />}
                </g>
              );
            })}
            {rubber && <path d={rubber} fill="none" stroke="var(--primary)" strokeWidth={1.5 / k} strokeDasharray={`${5 / k} ${4 / k}`} pointerEvents="none" />}
            {sel && (
              <g>
                <path d={pathD(sel)} fill="none" stroke="var(--primary)" strokeWidth={1.5 / k} opacity={0.7} pointerEvents="none" />
                {a && (
                  <>
                    {([["in", a.ix, a.iy], ["out", a.ox, a.oy]] as const).map(([side, hx, hy]) =>
                      hx || hy ? (
                        <g key={side}>
                          <line x1={a.x} y1={a.y} x2={a.x + hx} y2={a.y + hy} stroke="var(--primary)" strokeWidth={1.4 / k} pointerEvents="none" />
                          <g data-hd={side} className="cursor-pointer">
                            <circle cx={a.x + hx} cy={a.y + hy} r={14 / k} fill="transparent" />
                            <circle cx={a.x + hx} cy={a.y + hy} r={hs * 0.85} fill="var(--card)" stroke="var(--primary)" strokeWidth={2 / k} />
                          </g>
                        </g>
                      ) : null,
                    )}
                  </>
                )}
                {sel.pts.map((pt, i) => (
                  <g key={i} data-an={i} data-pid={sel.id} className="cursor-pointer">
                    <circle cx={pt.x} cy={pt.y} r={15 / k} fill="transparent" />
                    {pt.smooth ? (
                      <circle cx={pt.x} cy={pt.y} r={hs} fill={selA === i ? "var(--primary)" : "var(--card)"} stroke="var(--primary)" strokeWidth={2 / k} />
                    ) : (
                      <rect x={pt.x - hs} y={pt.y - hs} width={hs * 2} height={hs * 2} rx={1.5 / k} fill={selA === i ? "var(--primary)" : "var(--card)"} stroke="var(--primary)" strokeWidth={2 / k} />
                    )}
                    {i === 0 && active === sel.id && !sel.closed && sel.pts.length >= 3 && <circle cx={pt.x} cy={pt.y} r={hs * 2} fill="none" stroke="var(--success)" strokeWidth={1.6 / k} />}
                  </g>
                ))}
              </g>
            )}
            {tool === "pen" && hover && !drag.current && <circle cx={hover.x} cy={hover.y} r={3.5 / k} fill="var(--primary)" opacity={0.6} pointerEvents="none" />}
          </g>
        </svg>
      </div>

      <div className={cn(GLASS, "absolute start-3 top-3 flex items-center p-1")}>
        <TBtn label="Undo (Ctrl+Z)" disabled={!h.canUndo} onClick={undo}><Undo2 className="size-[18px]" /></TBtn>
        <TBtn label="Redo (Ctrl+Shift+Z)" disabled={!h.canRedo} onClick={redo}><Redo2 className="size-[18px]" /></TBtn>
        <span className="flex items-center @max-[480px]:hidden">
          <Sep />
          <TBtn label="Convert point: corner or smooth (C)" disabled={selA === null} onClick={() => sel && selA !== null && toggleSmooth(sel.id, selA)}><Spline className="size-[18px]" /></TBtn>
          <TBtn label="Delete (Del)" disabled={!sel} onClick={removeSel}><Trash className="size-[18px]" /></TBtn>
          <TBtn label="Export SVG" disabled={!paths.length} onClick={exportSvg}><Download className="size-[18px]" /></TBtn>
        </span>
      </div>
      <ZoomBar className="absolute end-3 top-3 @max-[480px]:hidden" k={k} onIn={() => vp.zoomStep(1.25)} onOut={() => vp.zoomStep(0.8)} onFit={fitAll} onReset={() => vp.zoomStep(1 / k)} />

      <div className="absolute inset-x-0 bottom-3 flex flex-col items-center gap-2 px-2">
        <div className={cn(GLASS, "flex max-w-full items-center gap-2 py-1 pe-1 ps-3 @max-[480px]:hidden")}>
          <code dir="ltr" className="max-w-[min(34rem,60vw)] truncate text-xs text-muted-foreground" title={d}>{d || "Click the canvas to place the first point"}</code>
          <button
            type="button"
            disabled={!d}
            onClick={copyD}
            className="flex h-9 shrink-0 items-center gap-1.5 rounded-xl border bg-card px-3 text-xs font-medium transition-transform hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-95 disabled:opacity-40"
          >
            {copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
            {copied ? "Copied" : "Copy d"}
          </button>
        </div>
        <div className="relative max-w-full" data-vp-panel>
          <AnimatePresence>
            {panel && (
              <motion.div {...pop} role="group" aria-label="Fill and stroke" className={cn(GLASS, "absolute bottom-full end-0 z-20 mb-2 w-60 p-3")}>
                {(["fill", "stroke"] as const).map((part) => (
                  <div key={part} className="mb-1">
                    <p className="px-1 text-xs font-medium capitalize text-muted-foreground">{part}</p>
                    <div className="flex flex-wrap">
                      {(part === "fill" ? ["none", ...COLORS] : COLORS).map((c) => (
                        <button
                          key={c}
                          type="button"
                          aria-label={`${part} ${c === "none" ? "none" : c.replace("-", " ")}`}
                          aria-pressed={shownStyle[part] === c}
                          onClick={() => apply({ [part]: c })}
                          className="flex size-9 items-center justify-center rounded-xl hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-90"
                        >
                          <span
                            className={cn("size-5 rounded-full border", shownStyle[part] === c && "ring-2 ring-foreground ring-offset-2 ring-offset-popover", c === "none" && "bg-[linear-gradient(135deg,transparent_45%,var(--destructive)_45%,var(--destructive)_55%,transparent_55%)]")}
                            style={{ background: c === "none" ? undefined : col(c) }}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
                <label className="flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="w-12">Stroke</span>
                  <input type="range" min={1} max={16} value={shownStyle.width} onChange={(e) => apply({ width: Number(e.target.value) })} aria-label="Stroke width" className="h-10 min-w-0 flex-1 accent-primary" />
                  <span className="w-5 text-end tabular-nums">{shownStyle.width}</span>
                </label>
              </motion.div>
            )}
          </AnimatePresence>
          <div className={cn(GLASS, "flex max-w-full items-center gap-0.5 overflow-x-auto p-1")} role="toolbar" aria-label="Pen tools">
            {TOOLS.map((t) => (
              <TBtn key={t.id} label={t.label} active={tool === t.id} onClick={() => pick(t.id)}>{t.icon}</TBtn>
            ))}
            <Sep />
            <TBtn label={`Snap to grid (G): ${snap ? "on" : "off"}`} active={snap} onClick={() => { setSnap(!snap); sfx(snap ? "toggle-off" : "toggle-on"); }}><Grid3x3 className="size-[18px]" /></TBtn>
            <button
              type="button"
              aria-label="Fill and stroke"
              aria-expanded={panel}
              onClick={() => { setPanel(!panel); sfx(panel ? "close" : "open"); }}
              className="flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-90 @max-[480px]:size-9"
            >
              <span className="relative size-6">
                <span className="absolute inset-0 rounded-md border-2" style={{ background: col(shownStyle.fill), borderColor: col(shownStyle.stroke) }} />
              </span>
            </button>
          </div>
        </div>
      </div>
      <Live text={msg} />
    </div>
  );
}

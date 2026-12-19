// Drawing pad: a freehand sketch canvas. Brush, marker and highlighter draw smooth, pressure-aware
// strokes as SVG paths (a stylus reports real pressure; a mouse or finger gets thickness from speed, so
// slow strokes swell and quick flicks thin out). The eraser removes whole strokes it touches. Pick a
// colour and size from the popover, change the paper (plain, grid, dots, tints), undo/redo every stroke,
// export a PNG. Wheel pans, ctrl/cmd+wheel or a two-finger pinch zooms, space+drag or the hand tool pans.
// Keys: B brush, M marker, H highlighter, E eraser, V hand, [ and ] size, ctrl+Z / ctrl+shift+Z undo / redo,
// Delete clears the page (undoable), + / - / 0 zoom. Every control is a real button with a label and
// a polite live region announces actions; respects prefers-reduced-motion and the sound setting.

import { useCallback, useEffect, useRef, useState, memo, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode, type RefObject } from "react";
import { animate, motion, AnimatePresence } from "motion/react";
import { Brush, Download, Eraser, Hand, Highlighter, Layers, Maximize, Minus, PenLine, Plus, Redo2, Trash, Undo2 } from "lucide-react";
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
    if (pts.current.size < 2) pinch.current = null;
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
  /** Space toggles hand-panning; returns true when it took the key. */
  const key = (e: { code: string; target: EventTarget | null; preventDefault: () => void }, isDown: boolean) => {
    if (e.code !== "Space" || fromField(e)) return false;
    e.preventDefault();
    space.current = isDown;
    setGrab(isDown);
    return true;
  };

  return { view, vr, size, grab, put, toWorld, local, zoomAt, zoomStep, glideTo, fit, down, move, up, key };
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


/** Rasterises an SVG string (colours already resolved) to a PNG blob. */
function svgToPng(svg: string, w: number, h: number, scale = 2): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = Math.round(w * scale);
      c.height = Math.round(h * scale);
      const g = c.getContext("2d");
      if (!g) return reject(new Error("No canvas"));
      g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      c.toBlob((b) => (b ? resolve(b) : reject(new Error("Export failed"))), "image/png");
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Export failed"));
    };
    img.src = url;
  });
}

// ---- drawing pad ---------------------------------------------------------------
export type PadTool = "brush" | "marker" | "highlighter" | "eraser" | "hand";
export type PadBackground = "paper" | "grid" | "dots" | "sky" | "mint" | "blush";
/** One stroke. `pts` are [x, y, pressure 0-1] in canvas units; `color` is a theme token name such as "chart-1". */
export type PadStroke = { id: string; tool: "brush" | "marker" | "highlighter"; color: string; size: number; pts: number[][] };

export type DrawingPadProps = {
  defaultStrokes?: PadStroke[];
  onChange?: (strokes: PadStroke[]) => void;
  defaultBackground?: PadBackground;
  /** How much strokes are rounded off, 0 to 100. */
  smoothing?: number;
  sound?: boolean;
  className?: string;
};

const INKS = ["foreground", "chart-1", "chart-2", "chart-3", "chart-4", "chart-5", "destructive", "success"];
const inkVar = (c: string) => `var(--${c})`;
const GRID_LINE = "color-mix(in oklab, var(--foreground) 11%, transparent)";
const BGS: Record<PadBackground, { label: string; fill: string; pattern?: "grid" | "dots" }> = {
  paper: { label: "Paper", fill: "var(--card)" },
  grid: { label: "Grid", fill: "var(--card)", pattern: "grid" },
  dots: { label: "Dots", fill: "var(--card)", pattern: "dots" },
  sky: { label: "Sky", fill: "color-mix(in oklab, var(--chart-1) 13%, var(--card))" },
  mint: { label: "Mint", fill: "color-mix(in oklab, var(--chart-2) 15%, var(--card))" },
  blush: { label: "Blush", fill: "color-mix(in oklab, var(--chart-4) 12%, var(--card))" },
};
const HIGHLIGHT = 3.4;
const f = (n: number) => Math.round(n * 10) / 10;

function smoothPts(pts: number[][], amount: number) {
  if (pts.length < 3 || amount <= 0) return pts;
  let cur = pts;
  for (let pass = 0; pass < 3; pass++) {
    const src = cur;
    cur = src.map((p, i) =>
      i === 0 || i === src.length - 1 ? p : [p[0] + ((src[i - 1][0] + src[i + 1][0]) / 2 - p[0]) * amount, p[1] + ((src[i - 1][1] + src[i + 1][1]) / 2 - p[1]) * amount, p[2]],
    );
  }
  return cur;
}

function linePath(p: number[][]) {
  if (p.length === 1) return `M${f(p[0][0])} ${f(p[0][1])}h0.01`;
  let d = `M${f(p[0][0])} ${f(p[0][1])}`;
  for (let i = 1; i < p.length - 1; i++) d += `Q${f(p[i][0])} ${f(p[i][1])} ${f((p[i][0] + p[i + 1][0]) / 2)} ${f((p[i][1] + p[i + 1][1]) / 2)}`;
  const l = p[p.length - 1];
  return p.length > 1 ? `${d}L${f(l[0])} ${f(l[1])}` : d;
}

/** Variable-width ribbon around the centre line: offset both sides by the pressure radius, smooth each side. */
function ribbon(p: number[][], size: number) {
  const L: Vec[] = [];
  const R: Vec[] = [];
  p.forEach((pt, i) => {
    const a = p[Math.max(0, i - 1)];
    const b = p[Math.min(p.length - 1, i + 1)];
    let dx = b[0] - a[0];
    let dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    const r = (size / 2) * (0.3 + 0.7 * pt[2]);
    L.push({ x: pt[0] - dy * r, y: pt[1] + dx * r });
    R.push({ x: pt[0] + dy * r, y: pt[1] - dx * r });
  });
  const side = (s: Vec[]) => {
    let d = "";
    for (let i = 1; i < s.length - 1; i++) d += `Q${f(s[i].x)} ${f(s[i].y)} ${f((s[i].x + s[i + 1].x) / 2)} ${f((s[i].y + s[i + 1].y) / 2)}`;
    return d + `L${f(s[s.length - 1].x)} ${f(s[s.length - 1].y)}`;
  };
  const Rr = [...R].reverse();
  return `M${f(L[0].x)} ${f(L[0].y)}${side(L)}L${f(Rr[0].x)} ${f(Rr[0].y)}${side(Rr)}Z`;
}

type Shape = { d: string; mode: "fill" | "line"; width: number; opacity: number; blend: boolean; dots: { x: number; y: number; r: number }[] };
function shapeOf(s: PadStroke, smoothing: number): Shape {
  const pts = smoothPts(s.pts, smoothing / 100);
  if (s.tool === "brush") {
    const dot = (p: number[]) => ({ x: p[0], y: p[1], r: (s.size / 2) * (0.3 + 0.7 * p[2]) });
    const dots = pts.length > 1 ? [dot(pts[0]), dot(pts[pts.length - 1])] : [dot(pts[0])];
    return { d: pts.length > 1 ? ribbon(pts, s.size) : "", mode: "fill", width: 0, opacity: 1, blend: false, dots };
  }
  const hl = s.tool === "highlighter";
  return { d: linePath(pts), mode: "line", width: hl ? s.size * HIGHLIGHT : s.size, opacity: hl ? 0.36 : 0.94, blend: hl, dots: [] };
}

const StrokeView = memo(function StrokeView({ stroke, smoothing }: { stroke: PadStroke; smoothing: number }) {
  const sh = shapeOf(stroke, smoothing);
  const c = inkVar(stroke.color);
  return (
    <g opacity={sh.opacity} style={sh.blend ? { mixBlendMode: "multiply" } : undefined}>
      {sh.mode === "fill" ? (
        <>
          {sh.d && <path d={sh.d} fill={c} />}
          {sh.dots.map((d, i) => <circle key={i} cx={d.x} cy={d.y} r={d.r} fill={c} />)}
        </>
      ) : (
        <path d={sh.d} fill="none" stroke={c} strokeWidth={sh.width} strokeLinecap={stroke.tool === "highlighter" ? "square" : "round"} strokeLinejoin="round" />
      )}
    </g>
  );
});

function strokeMarkup(s: PadStroke, smoothing: number) {
  const sh = shapeOf(s, smoothing);
  const c = inkVar(s.color);
  const blend = sh.blend ? ' style="mix-blend-mode:multiply"' : "";
  if (sh.mode === "fill")
    return `<g opacity="${sh.opacity}">${sh.d ? `<path d="${sh.d}" fill="${c}"/>` : ""}${sh.dots.map((d) => `<circle cx="${f(d.x)}" cy="${f(d.y)}" r="${f(d.r)}" fill="${c}"/>`).join("")}</g>`;
  return `<g opacity="${sh.opacity}"${blend}><path d="${sh.d}" fill="none" stroke="${c}" stroke-width="${f(sh.width)}" stroke-linecap="${s.tool === "highlighter" ? "square" : "round"}" stroke-linejoin="round"/></g>`;
}

function strokeBounds(list: PadStroke[]): Rect | null {
  if (!list.length) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const s of list) {
    const pad = (s.tool === "highlighter" ? s.size * HIGHLIGHT : s.size) / 2;
    for (const p of s.pts) {
      x0 = Math.min(x0, p[0] - pad);
      y0 = Math.min(y0, p[1] - pad);
      x1 = Math.max(x1, p[0] + pad);
      y1 = Math.max(y1, p[1] + pad);
    }
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

function segDist(p: Vec, a: number[], b: number[]) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  const t = l2 ? clamp(((p.x - a[0]) * dx + (p.y - a[1]) * dy) / l2, 0, 1) : 0;
  return Math.hypot(p.x - (a[0] + t * dx), p.y - (a[1] + t * dy));
}
function touches(s: PadStroke, p: Vec, r: number) {
  const reach = r + (s.tool === "highlighter" ? s.size * HIGHLIGHT : s.size) / 2;
  if (s.pts.length === 1) return Math.hypot(p.x - s.pts[0][0], p.y - s.pts[0][1]) <= reach;
  for (let i = 1; i < s.pts.length; i++) if (segDist(p, s.pts[i - 1], s.pts[i]) <= reach) return true;
  return false;
}

const TOOLS: { id: PadTool; label: string; key: string; icon: ReactNode }[] = [
  { id: "brush", label: "Brush (B)", key: "b", icon: <Brush className="size-[18px]" /> },
  { id: "marker", label: "Marker (M)", key: "m", icon: <PenLine className="size-[18px]" /> },
  { id: "highlighter", label: "Highlighter (H)", key: "h", icon: <Highlighter className="size-[18px]" /> },
  { id: "eraser", label: "Eraser (E)", key: "e", icon: <Eraser className="size-[18px]" /> },
  { id: "hand", label: "Hand (V)", key: "v", icon: <Hand className="size-[18px]" /> },
];

const pop = { initial: { opacity: 0, y: 8, scale: 0.96 }, animate: { opacity: 1, y: 0, scale: 1 }, exit: { opacity: 0, y: 6, scale: 0.97 }, transition: { type: "spring", stiffness: 420, damping: 30 } } as const;

export function DrawingPad({ defaultStrokes = [], onChange, defaultBackground = "grid", smoothing = 60, sound = true, className }: DrawingPadProps) {
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const h = useHistory<PadStroke[]>(defaultStrokes);
  const sfx = useSfx(sound);
  const [tool, setTool] = useState<PadTool>("brush");
  const [ink, setInk] = useState("foreground");
  const [size, setSize] = useState(7);
  const [bg, setBg] = useState<PadBackground>(defaultBackground);
  const [panel, setPanel] = useState<null | "ink" | "bg">(null);
  const [live, setLive] = useState<PadStroke | null>(null);
  const [hover, setHover] = useState<Vec | null>(null);
  const [msg, setMsg] = useState("");
  const gesture = useRef<{ id: number; kind: "draw" | "erase"; stroke: PadStroke; t: number; p: number; marked: boolean } | null>(null);
  const vp = useViewport(stage, {
    onPinchStart: () => {
      gesture.current = null;
      setLive(null);
    },
  });

  const strokes = h.state;
  const eraseR = size * 1.4 + 6;

  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    onChange?.(strokes);
  }, [strokes, onChange]);

  const fitted = useRef(false);
  useEffect(() => {
    if (fitted.current || !vp.size.w) return;
    fitted.current = true;
    vp.fit(strokeBounds(h.ref.current) ?? { x: 0, y: 0, w: 900, h: 560 }, 36, true);
  }, [vp.size.w]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!panel) return;
    const away = (e: PointerEvent) => {
      if (!(e.target instanceof Element) || !e.target.closest("[data-pad-panel]")) setPanel(null);
    };
    window.addEventListener("pointerdown", away);
    return () => window.removeEventListener("pointerdown", away);
  }, [panel]);

  const pick = (t: PadTool) => {
    setTool(t);
    setPanel(null);
    sfx("select");
  };
  const undo = () => h.undo() && (sfx("tick", 0.35), setMsg("Undid last stroke"));
  const redo = () => h.redo() && (sfx("tick", 0.65), setMsg("Redid stroke"));
  const clear = () => {
    if (!h.ref.current.length) return;
    h.set([]);
    sfx("delete");
    setMsg("Page cleared. Undo brings it back");
  };
  const fitAll = () => vp.fit(strokeBounds(h.ref.current) ?? { x: 0, y: 0, w: 900, h: 560 }, 36);

  const exportPng = async () => {
    const list = h.ref.current;
    const b = strokeBounds(list) ?? { x: 0, y: 0, w: 900, h: 560 };
    const pad = 36;
    const W = Math.ceil(b.w + pad * 2);
    const H = Math.ceil(b.h + pad * 2);
    const spec = BGS[bg];
    const pat = spec.pattern === "grid"
      ? `<pattern id="p" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M32 0H0V32" fill="none" stroke="${GRID_LINE}" stroke-width="1"/></pattern>`
      : spec.pattern === "dots"
        ? `<pattern id="p" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="12" cy="12" r="1.4" fill="${GRID_LINE}"/></pattern>`
        : "";
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="${f(b.x - pad)} ${f(b.y - pad)} ${W} ${H}"><defs>${pat}</defs><rect x="${f(b.x - pad)}" y="${f(b.y - pad)}" width="${W}" height="${H}" style="fill:${spec.fill}"/>${pat ? `<rect x="${f(b.x - pad)}" y="${f(b.y - pad)}" width="${W}" height="${H}" fill="url(#p)"/>` : ""}${list.map((s) => strokeMarkup(s, smoothing)).join("")}</svg>`;
    try {
      const blob = await svgToPng(resolveVars(svg, root.current ?? document.body), W, H, 2);
      saveFile("sketch.png", blob, "image/png");
      sfx("success");
      setMsg("Exported sketch.png");
    } catch {
      sfx("error");
      setMsg("Export failed");
    }
  };

  // ---- pointer ----
  const eraseAt = (w: Vec) => {
    const g = gesture.current;
    const cur = h.ref.current;
    const next = cur.filter((s) => !touches(s, w, eraseR));
    if (next.length === cur.length) return;
    if (g && !g.marked) {
      h.mark();
      g.marked = true;
      sfx("delete");
    }
    h.live(next);
  };
  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    root.current?.focus({ preventScroll: true });
    setPanel(null);
    if (vp.down(e, tool === "hand")) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const w = vp.toWorld(e.clientX, e.clientY);
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = e.pointerType === "pen" && e.pressure > 0 ? e.pressure : 0.6;
    const stroke: PadStroke = { id: uid(), tool: tool === "eraser" || tool === "hand" ? "brush" : tool, color: ink, size, pts: [[w.x, w.y, p]] };
    gesture.current = { id: e.pointerId, kind: tool === "eraser" ? "erase" : "draw", stroke, t: e.timeStamp, p, marked: false };
    if (tool === "eraser") eraseAt(w);
    else setLive({ ...stroke });
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    setHover(e.pointerType === "touch" ? null : vp.local(e.clientX, e.clientY));
    if (vp.move(e)) return;
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    const evs = e.nativeEvent.getCoalescedEvents?.();
    const list = evs && evs.length ? evs : [e.nativeEvent];
    const k = vp.vr.current.k;
    let added = false;
    for (const ev of list) {
      const w = vp.toWorld(ev.clientX, ev.clientY);
      if (g.kind === "erase") {
        eraseAt(w);
        continue;
      }
      const last = g.stroke.pts[g.stroke.pts.length - 1];
      const dist = Math.hypot(w.x - last[0], w.y - last[1]);
      if (dist * k < 1.4) continue;
      const speed = (dist * k) / Math.max(1, ev.timeStamp - g.t);
      const target = e.pointerType === "pen" && ev.pressure > 0 ? ev.pressure : clamp(1.05 - speed / 2.4, 0.3, 1);
      g.p = g.p * 0.78 + target * 0.22;
      g.stroke.pts.push([w.x, w.y, g.p]);
      g.t = ev.timeStamp;
      added = true;
    }
    if (added) setLive({ ...g.stroke, pts: [...g.stroke.pts] });
  };
  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (vp.up(e)) return;
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    gesture.current = null;
    if (g.kind === "draw") {
      h.set([...h.ref.current, { ...g.stroke, pts: [...g.stroke.pts] }]);
      setLive(null);
    }
  };

  const onKeyDown = (e: ReactKeyboardEvent) => {
    if (vp.key(e, true) || fromField(e)) return;
    const meta = e.ctrlKey || e.metaKey;
    const k = e.key.toLowerCase();
    if (meta && k === "z") {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
    } else if (meta && k === "y") {
      e.preventDefault();
      redo();
    } else if (!meta && TOOLS.some((t) => t.key === k)) pick(TOOLS.find((t) => t.key === k)!.id);
    else if (k === "[") setSize((s) => clamp(s - 2, 1, 40));
    else if (k === "]") setSize((s) => clamp(s + 2, 1, 40));
    else if (k === "delete" || k === "backspace") clear();
    else if (k === "escape") {
      gesture.current = null;
      setLive(null);
      setPanel(null);
    } else if (k === "+" || k === "=") vp.zoomStep(1.25);
    else if (k === "-") vp.zoomStep(0.8);
    else if (k === "0") fitAll();
  };

  const { x, y, k } = vp.view;
  const spec = BGS[bg];
  const ringSize = tool === "eraser" ? eraseR * 2 * k : (tool === "highlighter" ? size * HIGHLIGHT : size) * k;

  return (
    <div
      ref={root}
      tabIndex={0}
      role="application"
      aria-label="Drawing pad. Draw with a pointer; B, M, H, E and V pick tools."
      onKeyDown={onKeyDown}
      onKeyUp={(e) => void vp.key(e, false)}
      className={cn("@container relative h-full w-full overflow-hidden bg-muted outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50", className)}
    >
      <div
        ref={stage}
        dir="ltr"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onPointerLeave={() => setHover(null)}
        className={cn("absolute inset-0 touch-none select-none", tool === "hand" || vp.grab ? "cursor-grab active:cursor-grabbing" : "cursor-crosshair")}
      >
        <svg className="size-full" role="img" aria-label={`Sketch with ${strokes.length} strokes`}>
          <defs>
            <pattern id="dp-grid" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M32 0H0V32" fill="none" stroke={GRID_LINE} strokeWidth="1" /></pattern>
            <pattern id="dp-dots" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="12" cy="12" r="1.4" fill={GRID_LINE} /></pattern>
          </defs>
          <g transform={`translate(${x} ${y}) scale(${k})`}>
            <rect x={-30000} y={-30000} width={60000} height={60000} style={{ fill: spec.fill }} />
            {spec.pattern && <rect x={-30000} y={-30000} width={60000} height={60000} fill={`url(#dp-${spec.pattern})`} />}
            {strokes.map((s) => <StrokeView key={s.id} stroke={s} smoothing={smoothing} />)}
            {live && <StrokeView stroke={live} smoothing={smoothing} />}
          </g>
        </svg>
        {hover && !vp.grab && tool !== "hand" && (
          <span
            aria-hidden
            className="pointer-events-none absolute rounded-full border border-foreground/60 mix-blend-difference"
            style={{ width: Math.max(ringSize, 6), height: Math.max(ringSize, 6), left: hover.x - Math.max(ringSize, 6) / 2, top: hover.y - Math.max(ringSize, 6) / 2 }}
          />
        )}
        {!strokes.length && !live && (
          <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">Draw anywhere</p>
        )}
      </div>

      {/* history, paper, export */}
      <div className={cn(GLASS, "absolute start-3 top-3 flex items-center p-1")}>
        <TBtn label="Undo (Ctrl+Z)" disabled={!h.canUndo} onClick={undo}><Undo2 className="size-[18px]" /></TBtn>
        <TBtn label="Redo (Ctrl+Shift+Z)" disabled={!h.canRedo} onClick={redo}><Redo2 className="size-[18px]" /></TBtn>
        <span className="flex items-center @max-[480px]:hidden">
          <Sep />
          <div className="relative" data-pad-panel>
            <TBtn label="Paper" active={panel === "bg"} onClick={() => { setPanel(panel === "bg" ? null : "bg"); sfx(panel === "bg" ? "close" : "open"); }}><Layers className="size-[18px]" /></TBtn>
            <AnimatePresence>
              {panel === "bg" && (
                <motion.div {...pop} role="group" aria-label="Paper" className={cn(GLASS, "absolute start-0 top-full z-20 mt-2 grid w-48 grid-cols-3 gap-1.5 p-2")}>
                  {(Object.keys(BGS) as PadBackground[]).map((id) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={bg === id}
                      onClick={() => { setBg(id); sfx("tick", 0.5); }}
                      className={cn("flex flex-col items-center gap-1 rounded-xl p-1.5 text-[11px] text-muted-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", bg === id && "bg-accent text-accent-foreground")}
                    >
                      <span className="size-9 rounded-lg border" style={{ background: BGS[id].fill }} />
                      {BGS[id].label}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <TBtn label="Clear page" disabled={!strokes.length} onClick={clear}><Trash className="size-[18px]" /></TBtn>
          <TBtn label="Export PNG" onClick={exportPng}><Download className="size-[18px]" /></TBtn>
        </span>
      </div>
      <ZoomBar
        className="absolute end-3 top-3 @max-[480px]:hidden"
        k={k}
        onIn={() => vp.zoomStep(1.25)}
        onOut={() => vp.zoomStep(0.8)}
        onFit={fitAll}
        onReset={() => vp.zoomStep(1 / k)}
      />

      {/* tools */}
      <div className="absolute inset-x-0 bottom-3 flex justify-center px-2">
        <div className="relative max-w-full" data-pad-panel>
          <AnimatePresence>
            {panel === "ink" && (
              <motion.div {...pop} role="group" aria-label="Colour and size" className={cn(GLASS, "absolute bottom-full start-1/2 z-20 mb-2 w-60 -translate-x-1/2 p-3 rtl:translate-x-1/2")}>
                <div className="grid grid-cols-4 gap-1">
                  {INKS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-label={`Colour ${c.replace("-", " ")}`}
                      aria-pressed={ink === c}
                      onClick={() => { setInk(c); sfx("tick", 0.55); }}
                      className="flex size-11 items-center justify-center rounded-xl transition-transform hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-90"
                    >
                      <span className={cn("size-7 rounded-full border-2 border-transparent transition-all", ink === c && "scale-110 border-background ring-2 ring-foreground")} style={{ background: inkVar(c) }} />
                    </button>
                  ))}
                </div>
                <label className="mt-2 flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="w-8">Size</span>
                  <input type="range" min={1} max={40} value={size} onChange={(e) => setSize(Number(e.target.value))} className="h-10 flex-1 accent-primary" aria-label="Stroke size" />
                  <span className="w-6 text-end tabular-nums">{size}</span>
                </label>
                <svg viewBox="0 0 200 36" className="mt-1 h-9 w-full" aria-hidden>
                  <path d="M12 24 C 50 4, 80 38, 110 18 S 170 6, 188 20" fill="none" stroke={inkVar(ink)} strokeWidth={Math.min(size, 28) * (tool === "highlighter" ? 1.4 : 1)} strokeLinecap="round" opacity={tool === "highlighter" ? 0.4 : 1} />
                </svg>
              </motion.div>
            )}
          </AnimatePresence>
          <div className={cn(GLASS, "flex items-center gap-0.5 overflow-x-auto p-1")} role="toolbar" aria-label="Drawing tools">
            {TOOLS.map((t) => (
              <TBtn key={t.id} label={t.label} active={tool === t.id} onClick={() => pick(t.id)}>
                {t.icon}
              </TBtn>
            ))}
            <Sep />
            <button
              type="button"
              aria-label="Colour and size"
              aria-expanded={panel === "ink"}
              onClick={() => { setPanel(panel === "ink" ? null : "ink"); sfx(panel === "ink" ? "close" : "open"); }}
              className="flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-90 @max-[480px]:size-9"
            >
              <span className="size-6 rounded-full border-2 border-background ring-2 ring-border" style={{ background: inkVar(ink) }} />
            </button>
          </div>
        </div>
      </div>
      <Live text={msg} />
    </div>
  );
}

// Image annotator: mark up a picture with arrows, rectangles, ellipses, text labels, numbered pins,
// blur boxes and solid redaction boxes. The picture is any SVG you pass in (draw it, or render your
// own <image>); annotations live in picture coordinates, so they stay crisp at any zoom. The select tool
// moves things and shows resize handles (an arrow gets two end handles; shift keeps squares and snaps
// arrows to 15 degrees). Pick a colour and stroke width from the style popover (it restyles the selection).
// Undo/redo every change (a drag is one step), duplicate, delete, and export a flattened PNG.
// Wheel pans, ctrl/cmd+wheel or a pinch zooms, space+drag pans. Keys: V select, A arrow, R rectangle,
// O ellipse, T text, N pin, B blur, X redact, arrows nudge (shift = 10), Delete removes, ctrl+D duplicates,
// ctrl+Z / ctrl+shift+Z undo / redo, Enter edits a label, Escape deselects.
// Tip for the image: style it with SVG attributes (not classes) so the PNG export keeps it.

import { useCallback, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode, type RefObject } from "react";
import { animate, motion, AnimatePresence } from "motion/react";
import { Circle, Copy, Download, EyeOff, Hand, Maximize, MapPin, Minus, MousePointer2, MoveUpRight, Plus, Redo2, Square, Trash, Type, Undo2, Droplets } from "lucide-react";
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

// ---- image annotator -------------------------------------------------------------
export type AnnotationKind = "arrow" | "rect" | "ellipse" | "text" | "pin" | "blur" | "redact";
/** Arrows use (x, y) to (x2, y2); boxes use x, y, w, h; text and pins use x, y (a pin's tip). */
export type Annotation = { id: string; kind: AnnotationKind; x: number; y: number; w: number; h: number; x2: number; y2: number; text: string; color: string; width: number };
export type AnnotatorTool = "select" | "arrow" | "rect" | "ellipse" | "text" | "pin" | "blur" | "redact" | "hand";

export function annotation(kind: AnnotationKind, p: Partial<Annotation> = {}): Annotation {
  return { id: uid(), kind, x: 0, y: 0, w: 0, h: 0, x2: 0, y2: 0, text: "", color: "destructive", width: 4, ...p };
}

export type ImageAnnotatorProps = {
  /** SVG content of the picture, in a `imageSize` coordinate space. Use attributes, not classes, so export keeps it. */
  image?: ReactNode;
  imageSize?: { w: number; h: number };
  defaultAnnotations?: Annotation[];
  onChange?: (annotations: Annotation[]) => void;
  /** Blur radius of blur boxes, in picture units. */
  blur?: number;
  sound?: boolean;
  className?: string;
};

const COLORS = ["destructive", "chart-1", "chart-3", "success", "chart-4", "foreground", "card"];
const col = (c: string) => `var(--${c})`;
const FONT = "Inter Variable, ui-sans-serif, system-ui, sans-serif";
const fontSize = (a: Annotation) => 16 + a.width * 3;
const textW = (a: Annotation) => Math.max(48, a.text.length * fontSize(a) * 0.56 + 26);

function box(a: Annotation): Rect {
  if (a.kind === "arrow") return { x: Math.min(a.x, a.x2), y: Math.min(a.y, a.y2), w: Math.abs(a.x2 - a.x), h: Math.abs(a.y2 - a.y) };
  if (a.kind === "text") return { x: a.x, y: a.y, w: textW(a), h: fontSize(a) * 1.7 };
  if (a.kind === "pin") return { x: a.x - 16, y: a.y - 46, w: 32, h: 46 };
  return { x: a.x, y: a.y, w: a.w, h: a.h };
}

const HANDLES: { id: string; fx: number; fy: number; cursor: string }[] = [
  { id: "nw", fx: 0, fy: 0, cursor: "nwse-resize" }, { id: "n", fx: 0.5, fy: 0, cursor: "ns-resize" }, { id: "ne", fx: 1, fy: 0, cursor: "nesw-resize" },
  { id: "e", fx: 1, fy: 0.5, cursor: "ew-resize" }, { id: "se", fx: 1, fy: 1, cursor: "nwse-resize" }, { id: "s", fx: 0.5, fy: 1, cursor: "ns-resize" },
  { id: "sw", fx: 0, fy: 1, cursor: "nesw-resize" }, { id: "w", fx: 0, fy: 0.5, cursor: "ew-resize" },
];

function Placeholder({ w, h }: { w: number; h: number }) {
  return (
    <g>
      <defs>
        <linearGradient id="ia-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--chart-1)" stopOpacity="0.35" />
          <stop offset="1" stopColor="var(--chart-3)" stopOpacity="0.35" />
        </linearGradient>
      </defs>
      <rect width={w} height={h} fill="url(#ia-sky)" />
      <circle cx={w * 0.72} cy={h * 0.3} r={h * 0.1} fill="var(--chart-3)" />
      <path d={`M0 ${h} L0 ${h * 0.7} Q${w * 0.3} ${h * 0.5} ${w * 0.55} ${h * 0.72} T${w} ${h * 0.66} L${w} ${h}Z`} fill="var(--chart-2)" opacity="0.75" />
    </g>
  );
}

function arrowHead(a: Annotation) {
  const ang = Math.atan2(a.y2 - a.y, a.x2 - a.x);
  const L = 12 + a.width * 3.2;
  const sp = 0.42;
  const bx = a.x2 - Math.cos(ang) * L * 0.7;
  const by = a.y2 - Math.sin(ang) * L * 0.7;
  return {
    tail: { x: bx, y: by },
    head: `${a.x2},${a.y2} ${a.x2 - Math.cos(ang - sp) * L},${a.y2 - Math.sin(ang - sp) * L} ${a.x2 - Math.cos(ang + sp) * L},${a.y2 - Math.sin(ang + sp) * L}`,
  };
}

function AnnotationView({ a, n, image, size }: { a: Annotation; n: number; image: ReactNode; size: { w: number; h: number } }) {
  const c = col(a.color);
  const hit = { "data-ann": a.id } as const;
  switch (a.kind) {
    case "arrow": {
      const { tail, head } = arrowHead(a);
      return (
        <g {...hit}>
          <line x1={a.x} y1={a.y} x2={a.x2} y2={a.y2} stroke="transparent" strokeWidth={Math.max(24, a.width * 4)} strokeLinecap="round" />
          <line x1={a.x} y1={a.y} x2={tail.x} y2={tail.y} stroke={c} strokeWidth={a.width} strokeLinecap="round" />
          <polygon points={head} fill={c} stroke={c} strokeWidth={a.width * 0.4} strokeLinejoin="round" />
        </g>
      );
    }
    case "rect":
      return <rect {...hit} x={a.x} y={a.y} width={a.w} height={a.h} rx={8} fill={c} fillOpacity={0.1} stroke={c} strokeWidth={a.width} />;
    case "ellipse":
      return <ellipse {...hit} cx={a.x + a.w / 2} cy={a.y + a.h / 2} rx={a.w / 2} ry={a.h / 2} fill={c} fillOpacity={0.1} stroke={c} strokeWidth={a.width} />;
    case "text": {
      const fs = fontSize(a);
      const w = textW(a);
      return (
        <g {...hit}>
          <rect x={a.x} y={a.y} width={w} height={fs * 1.7} rx={fs * 0.45} fill="var(--card)" stroke={c} strokeWidth={Math.max(2, a.width * 0.6)} />
          <text x={a.x + 13} y={a.y + fs * 1.2} fontSize={fs} fontWeight={600} fill={c} fontFamily={FONT}>{a.text}</text>
        </g>
      );
    }
    case "pin":
      return (
        <g {...hit}>
          <path d={`M${a.x} ${a.y} L${a.x - 11} ${a.y - 26} L${a.x + 11} ${a.y - 26}Z`} fill={c} />
          <circle cx={a.x} cy={a.y - 30} r={16} fill={c} stroke="var(--card)" strokeWidth={2.5} />
          <text x={a.x} y={a.y - 30} fontSize={16} fontWeight={700} textAnchor="middle" dominantBaseline="central" fill="var(--card)" fontFamily={FONT}>{n}</text>
        </g>
      );
    case "blur": {
      const id = `ia-clip-${a.id}`;
      return (
        <g {...hit}>
          <clipPath id={id}><rect x={a.x} y={a.y} width={a.w} height={a.h} rx={6} /></clipPath>
          <g clipPath={`url(#${id})`}>
            <g filter="url(#ia-blur)">{image ?? <Placeholder w={size.w} h={size.h} />}</g>
            <rect x={a.x} y={a.y} width={a.w} height={a.h} fill="var(--card)" opacity={0.18} />
          </g>
          <rect x={a.x} y={a.y} width={a.w} height={a.h} rx={6} fill="none" stroke="var(--border)" strokeWidth={1} />
        </g>
      );
    }
    default:
      return <rect {...hit} x={a.x} y={a.y} width={a.w} height={a.h} rx={4} fill="var(--foreground)" />;
  }
}

const TOOLS: { id: AnnotatorTool; label: string; key: string; icon: ReactNode }[] = [
  { id: "select", label: "Select (V)", key: "v", icon: <MousePointer2 className="size-[18px]" /> },
  { id: "arrow", label: "Arrow (A)", key: "a", icon: <MoveUpRight className="size-[18px]" /> },
  { id: "rect", label: "Rectangle (R)", key: "r", icon: <Square className="size-[18px]" /> },
  { id: "ellipse", label: "Ellipse (O)", key: "o", icon: <Circle className="size-[18px]" /> },
  { id: "text", label: "Text (T)", key: "t", icon: <Type className="size-[18px]" /> },
  { id: "pin", label: "Numbered pin (N)", key: "n", icon: <MapPin className="size-[18px]" /> },
  { id: "blur", label: "Blur box (B)", key: "b", icon: <Droplets className="size-[18px]" /> },
  { id: "redact", label: "Redact box (X)", key: "x", icon: <EyeOff className="size-[18px]" /> },
  { id: "hand", label: "Hand (H)", key: "h", icon: <Hand className="size-[18px]" /> },
];
const pop = { initial: { opacity: 0, y: 8, scale: 0.96 }, animate: { opacity: 1, y: 0, scale: 1 }, exit: { opacity: 0, y: 6, scale: 0.97 }, transition: { type: "spring", stiffness: 420, damping: 30 } } as const;

type Drag = { id: number; mode: "create" | "move" | "resize"; target: string; handle?: string; start: Vec; orig: Annotation; marked: boolean };

export function ImageAnnotator({
  image,
  imageSize = { w: 1200, h: 750 },
  defaultAnnotations = [],
  onChange,
  blur = 12,
  sound = true,
  className,
}: ImageAnnotatorProps) {
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const docRef = useRef<SVGGElement>(null);
  const h = useHistory<Annotation[]>(defaultAnnotations);
  const sfx = useSfx(sound);
  const [tool, setTool] = useState<AnnotatorTool>("select");
  const [sel, setSel] = useState<string | null>(null);
  const [color, setColor] = useState("destructive");
  const [width, setWidth] = useState(4);
  const [panel, setPanel] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [msg, setMsg] = useState("");
  const drag = useRef<Drag | null>(null);
  const sliding = useRef(false);
  const vp = useViewport(stage, { min: 0.1, max: 6, onPinchStart: () => { drag.current = null; } });
  const list = h.state;
  const W = imageSize.w;
  const H = imageSize.h;

  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    onChange?.(list);
  }, [list, onChange]);

  const fitAll = useCallback(() => vp.fit({ x: 0, y: 0, w: W, h: H }, 28), [vp.fit, W, H]); // eslint-disable-line react-hooks/exhaustive-deps
  const fitted = useRef(false);
  useEffect(() => {
    if (fitted.current || !vp.size.w) return;
    fitted.current = true;
    vp.fit({ x: 0, y: 0, w: W, h: H }, 28, true);
  }, [vp.size.w]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!panel) return;
    const away = (e: PointerEvent) => {
      if (!(e.target instanceof Element) || !e.target.closest("[data-ia-panel]")) setPanel(false);
    };
    window.addEventListener("pointerdown", away);
    return () => window.removeEventListener("pointerdown", away);
  }, [panel]);

  const selected = list.find((a) => a.id === sel) ?? null;
  const shownColor = selected?.color ?? color;
  const shownWidth = selected?.width ?? width;
  const pinNo = (id: string) => list.filter((a) => a.kind === "pin").findIndex((a) => a.id === id) + 1;

  const patch = (id: string, p: Partial<Annotation>, live = true) => {
    const next = h.ref.current.map((a) => (a.id === id ? { ...a, ...p } : a));
    if (live) h.live(next);
    else h.set(next);
  };
  const choose = (id: string | null) => {
    setSel(id);
    if (id) sfx("select");
  };
  const pick = (t: AnnotatorTool) => {
    setTool(t);
    setPanel(false);
    sfx("tick", 0.4);
  };
  const remove = () => {
    if (!sel) return;
    h.set(h.ref.current.filter((a) => a.id !== sel));
    setSel(null);
    sfx("delete");
    setMsg("Annotation deleted");
  };
  const duplicate = () => {
    if (!selected) return;
    const copy = { ...selected, id: uid(), x: selected.x + 28, y: selected.y + 28, x2: selected.x2 + 28, y2: selected.y2 + 28 };
    h.set([...h.ref.current, copy]);
    setSel(copy.id);
    sfx("pop");
    setMsg("Duplicated");
  };
  const undo = () => {
    if (h.undo()) {
      sfx("tick", 0.35);
      setMsg("Undone");
    }
  };
  const redo = () => {
    if (h.redo()) {
      sfx("tick", 0.65);
      setMsg("Redone");
    }
  };
  const nudge = (dx: number, dy: number) => {
    if (!selected) return;
    patch(selected.id, { x: selected.x + dx, y: selected.y + dy, x2: selected.x2 + dx, y2: selected.y2 + dy }, false);
  };

  // ---- text editing ----
  const startEdit = (a: Annotation) => {
    setEditing(a.id);
    setDraft(a.text);
  };
  const finishEdit = (commit: boolean) => {
    const id = editing;
    if (!id) return;
    setEditing(null);
    const text = draft.trim();
    if (!commit || !text) {
      if (!h.ref.current.find((a) => a.id === id)?.text) {
        h.live(h.ref.current.filter((a) => a.id !== id));
        setSel(null);
      }
      return;
    }
    patch(id, { text }, true);
    root.current?.focus({ preventScroll: true });
  };

  // ---- pointer ----
  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    root.current?.focus({ preventScroll: true });
    setPanel(false);
    if (vp.down(e, tool === "hand")) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const w = vp.toWorld(e.clientX, e.clientY);
    const el = e.target as Element;
    const handle = el.closest("[data-handle]")?.getAttribute("data-handle") ?? null;
    const hitId = el.closest("[data-ann]")?.getAttribute("data-ann") ?? null;
    e.currentTarget.setPointerCapture(e.pointerId);
    if (tool === "select") {
      if (handle && selected) {
        drag.current = { id: e.pointerId, mode: "resize", target: selected.id, handle, start: w, orig: selected, marked: false };
      } else if (hitId) {
        const a = list.find((x) => x.id === hitId);
        if (!a) return;
        if (sel !== hitId) choose(hitId);
        drag.current = { id: e.pointerId, mode: "move", target: hitId, start: w, orig: a, marked: false };
      } else setSel(null);
      return;
    }
    if (tool === "hand") return;
    const base = annotation(tool, { x: w.x, y: w.y, x2: w.x, y2: w.y, color: tool === "redact" ? "foreground" : color, width });
    if (tool === "text") base.text = "";
    h.mark();
    h.live([...list, base]);
    setSel(base.id);
    if (tool === "pin" || tool === "text") {
      sfx("pop");
      setTool("select");
      if (tool === "text") startEdit(base);
      drag.current = null;
      return;
    }
    drag.current = { id: e.pointerId, mode: "create", target: base.id, start: w, orig: base, marked: true };
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (vp.move(e)) return;
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const w = vp.toWorld(e.clientX, e.clientY);
    const o = d.orig;
    const dx = w.x - d.start.x;
    const dy = w.y - d.start.y;
    if (d.mode === "move") {
      if (!d.marked && (Math.abs(dx) + Math.abs(dy)) * vp.vr.current.k < 3) return;
      if (!d.marked) {
        h.mark();
        d.marked = true;
      }
      patch(d.target, { x: o.x + dx, y: o.y + dy, x2: o.x2 + dx, y2: o.y2 + dy });
      return;
    }
    if (o.kind === "arrow") {
      let px = w.x;
      let py = w.y;
      const fromX = d.mode === "create" || d.handle === "p2" ? o.x : o.x2;
      const fromY = d.mode === "create" || d.handle === "p2" ? o.y : o.y2;
      if (e.shiftKey) {
        const ang = Math.round(Math.atan2(py - fromY, px - fromX) / (Math.PI / 12)) * (Math.PI / 12);
        const len = Math.hypot(px - fromX, py - fromY);
        px = fromX + Math.cos(ang) * len;
        py = fromY + Math.sin(ang) * len;
      }
      if (d.mode === "create" || d.handle === "p2") patch(d.target, { x2: px, y2: py });
      else patch(d.target, { x: px, y: py });
      return;
    }
    if (d.mode === "create") {
      let ex = w.x;
      let ey = w.y;
      if (e.shiftKey) {
        const m = Math.max(Math.abs(ex - o.x), Math.abs(ey - o.y));
        ex = o.x + Math.sign(ex - o.x || 1) * m;
        ey = o.y + Math.sign(ey - o.y || 1) * m;
      }
      patch(d.target, { x: Math.min(o.x, ex), y: Math.min(o.y, ey), w: Math.abs(ex - o.x), h: Math.abs(ey - o.y) });
      return;
    }
    // resize a box from one of eight handles
    const hd = d.handle ?? "";
    let x0 = o.x, y0 = o.y, x1 = o.x + o.w, y1 = o.y + o.h;
    if (hd.includes("w")) x0 += dx;
    if (hd.includes("e")) x1 += dx;
    if (hd.includes("n")) y0 += dy;
    if (hd.includes("s")) y1 += dy;
    if (e.shiftKey && hd.length === 2 && o.w && o.h) {
      const ratio = o.w / o.h;
      const nw = Math.abs(x1 - x0);
      const nh = Math.abs(y1 - y0);
      if (nw / nh > ratio) {
        const fix = nw / ratio;
        if (hd.includes("n")) y0 = y1 - fix * Math.sign(y1 - y0 || 1);
        else y1 = y0 + fix * Math.sign(y1 - y0 || 1);
      } else {
        const fix = nh * ratio;
        if (hd.includes("w")) x0 = x1 - fix * Math.sign(x1 - x0 || 1);
        else x1 = x0 + fix * Math.sign(x1 - x0 || 1);
      }
    }
    if (!d.marked) {
      h.mark();
      d.marked = true;
    }
    patch(d.target, { x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0), h: Math.abs(y1 - y0) });
  };
  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (vp.up(e)) return;
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (d.mode !== "create") return;
    const a = h.ref.current.find((x) => x.id === d.target);
    if (a) {
      const tiny = a.kind === "arrow" ? Math.hypot(a.x2 - a.x, a.y2 - a.y) < 8 : a.w < 8 && a.h < 8;
      if (tiny) {
        // a click rather than a drag: drop a sensibly sized default
        if (a.kind === "arrow") patch(a.id, { x2: a.x + 170, y2: a.y + 70 });
        else patch(a.id, { x: a.x - 90, y: a.y - 55, w: 180, h: 110 });
      }
    }
    sfx("pop");
    setTool("select");
  };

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
    } else if (!meta && TOOLS.some((t) => t.key === k)) pick(TOOLS.find((t) => t.key === k)!.id);
    else if (k === "delete" || k === "backspace") {
      e.preventDefault();
      remove();
    } else if (k === "escape") {
      drag.current = null;
      setSel(null);
      setPanel(false);
      setTool("select");
    } else if (k === "enter" && selected?.kind === "text") startEdit(selected);
    else if (k.startsWith("arrow") && selected) {
      e.preventDefault();
      nudge(k === "arrowleft" ? -step : k === "arrowright" ? step : 0, k === "arrowup" ? -step : k === "arrowdown" ? step : 0);
    } else if (k === "+" || k === "=") vp.zoomStep(1.25);
    else if (k === "-") vp.zoomStep(0.8);
    else if (k === "0") fitAll();
  };

  const exportPng = async () => {
    const doc = docRef.current;
    if (!doc) return;
    const clone = doc.cloneNode(true) as SVGGElement;
    clone.querySelectorAll("[data-ui]").forEach((n) => n.remove());
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${new XMLSerializer().serializeToString(clone)}</svg>`;
    try {
      const blob = await svgToPng(resolveVars(svg, root.current ?? document.body), W, H, 2);
      saveFile("annotated.png", blob, "image/png");
      sfx("success");
      setMsg("Exported annotated.png");
    } catch {
      sfx("error");
      setMsg("Export failed");
    }
  };

  const { x, y, k } = vp.view;
  const hs = 6 / k;
  const sb = selected ? box(selected) : null;
  const editingA = list.find((a) => a.id === editing) ?? null;
  const cursor = tool === "hand" || vp.grab ? "cursor-grab active:cursor-grabbing" : tool === "select" ? "cursor-default" : tool === "text" ? "cursor-text" : "cursor-crosshair";

  return (
    <div
      ref={root}
      tabIndex={0}
      role="application"
      aria-label="Image annotator. Pick a tool, then drag on the picture. Press V for select."
      onKeyDown={onKeyDown}
      onKeyUp={(e) => void vp.key(e, false)}
      className={cn("@container relative h-full w-full overflow-hidden bg-muted outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50", className)}
    >
      <div ref={stage} dir="ltr" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} className={cn("absolute inset-0 touch-none select-none", cursor)}>
        <svg className="size-full" role="img" aria-label={`Annotated image with ${list.length} annotations`}>
          <g transform={`translate(${x} ${y}) scale(${k})`}>
            <rect x={0} y={0} width={W} height={H} rx={2} fill="var(--card)" style={{ filter: "drop-shadow(0 10px 28px oklch(0 0 0 / 0.22))" }} data-ui />
            <g ref={docRef}>
              <defs>
                <filter id="ia-blur" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation={blur} edgeMode="duplicate" /></filter>
                <clipPath id="ia-frame"><rect width={W} height={H} /></clipPath>
              </defs>
              <g clipPath="url(#ia-frame)">
                {image ?? <Placeholder w={W} h={H} />}
                {list.map((a) => <AnnotationView key={a.id} a={a} n={pinNo(a.id)} image={image} size={imageSize} />)}
              </g>
            </g>
            {selected && sb && !editing && (
              <g data-ui>
                {selected.kind === "arrow" ? (
                  <>
                    <line x1={selected.x} y1={selected.y} x2={selected.x2} y2={selected.y2} stroke="var(--primary)" strokeWidth={1.5 / k} strokeDasharray={`${4 / k} ${3 / k}`} pointerEvents="none" />
                    {[{ id: "p1", px: selected.x, py: selected.y }, { id: "p2", px: selected.x2, py: selected.y2 }].map((p) => (
                      <circle key={p.id} data-handle={p.id} cx={p.px} cy={p.py} r={hs * 1.15} fill="var(--card)" stroke="var(--primary)" strokeWidth={2 / k} className="cursor-pointer" />
                    ))}
                  </>
                ) : (
                  <>
                    <rect x={sb.x - 3 / k} y={sb.y - 3 / k} width={sb.w + 6 / k} height={sb.h + 6 / k} fill="none" stroke="var(--primary)" strokeWidth={1.5 / k} pointerEvents="none" />
                    {(selected.kind === "text" || selected.kind === "pin" ? [] : HANDLES).map((hd) => (
                      <rect
                        key={hd.id}
                        data-handle={hd.id}
                        x={sb.x + sb.w * hd.fx - hs}
                        y={sb.y + sb.h * hd.fy - hs}
                        width={hs * 2}
                        height={hs * 2}
                        rx={hs * 0.5}
                        fill="var(--card)"
                        stroke="var(--primary)"
                        strokeWidth={2 / k}
                        style={{ cursor: hd.cursor }}
                      />
                    ))}
                  </>
                )}
              </g>
            )}
          </g>
        </svg>
        {editingA && (
          <input
            autoFocus
            aria-label="Label text"
            value={draft}
            dir="auto"
            onChange={(e) => setDraft(e.target.value)}
            onPointerDown={(e) => e.stopPropagation()}
            onBlur={() => finishEdit(true)}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === "Enter") finishEdit(true);
              else if (e.key === "Escape") finishEdit(false);
            }}
            placeholder="Type a label"
            className="absolute rounded-xl border-2 border-primary bg-card px-2 font-semibold text-foreground outline-none"
            style={{ left: x + editingA.x * k, top: y + editingA.y * k, height: fontSize(editingA) * 1.7 * k, minWidth: 120, width: Math.max(120, textW({ ...editingA, text: draft || "Type a label" }) * k), fontSize: fontSize(editingA) * k }}
          />
        )}
      </div>

      <div className={cn(GLASS, "absolute start-3 top-3 flex items-center p-1")}>
        <TBtn label="Undo (Ctrl+Z)" disabled={!h.canUndo} onClick={undo}><Undo2 className="size-[18px]" /></TBtn>
        <TBtn label="Redo (Ctrl+Shift+Z)" disabled={!h.canRedo} onClick={redo}><Redo2 className="size-[18px]" /></TBtn>
        <span className="flex items-center @max-[480px]:hidden">
          <Sep />
          <TBtn label="Duplicate (Ctrl+D)" disabled={!selected} onClick={duplicate}><Copy className="size-[18px]" /></TBtn>
          <TBtn label="Delete (Del)" disabled={!selected} onClick={remove}><Trash className="size-[18px]" /></TBtn>
          <Sep />
          <TBtn label="Export PNG" onClick={exportPng}><Download className="size-[18px]" /></TBtn>
        </span>
      </div>
      <ZoomBar className="absolute end-3 top-3 @max-[480px]:hidden" k={k} onIn={() => vp.zoomStep(1.25)} onOut={() => vp.zoomStep(0.8)} onFit={fitAll} onReset={() => vp.zoomStep(1 / k)} />

      <div className="absolute inset-x-0 bottom-3 flex justify-center px-2">
        <div className="relative max-w-full" data-ia-panel>
          <AnimatePresence>
            {panel && (
              <motion.div {...pop} role="group" aria-label="Style" className={cn(GLASS, "absolute bottom-full end-0 z-20 mb-2 w-56 p-3")}>
                <div className="flex flex-wrap gap-1">
                  {COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-label={`Colour ${c.replace("-", " ")}`}
                      aria-pressed={shownColor === c}
                      onClick={() => {
                        setColor(c);
                        if (selected) patch(selected.id, { color: c }, false);
                        sfx("tick", 0.55);
                      }}
                      className="flex size-10 items-center justify-center rounded-xl hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-90"
                    >
                      <span className={cn("size-6 rounded-full border transition-all", shownColor === c && "scale-110 ring-2 ring-foreground ring-offset-2 ring-offset-popover")} style={{ background: col(c) }} />
                    </button>
                  ))}
                </div>
                <label className="mt-2 flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="w-10">Weight</span>
                  <input
                    type="range"
                    min={2}
                    max={10}
                    value={shownWidth}
                    aria-label="Stroke weight"
                    className="h-10 flex-1 accent-primary"
                    onPointerDown={() => {
                      sliding.current = true;
                      if (selected) h.mark();
                    }}
                    onPointerUp={() => (sliding.current = false)}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setWidth(v);
                      if (selected) patch(selected.id, { width: v }, sliding.current);
                    }}
                  />
                </label>
              </motion.div>
            )}
          </AnimatePresence>
          <div className={cn(GLASS, "flex max-w-full items-center gap-0.5 overflow-x-auto p-1")} role="toolbar" aria-label="Annotation tools">
            {TOOLS.map((t) => (
              <TBtn key={t.id} label={t.label} active={tool === t.id} onClick={() => pick(t.id)}>{t.icon}</TBtn>
            ))}
            <Sep />
            <button
              type="button"
              aria-label="Colour and weight"
              aria-expanded={panel}
              onClick={() => { setPanel(!panel); sfx(panel ? "close" : "open"); }}
              className="flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-90 @max-[480px]:size-9"
            >
              <span className="size-6 rounded-full border-2 border-background ring-2 ring-border" style={{ background: col(shownColor) }} />
            </button>
          </div>
        </div>
      </div>
      <Live text={msg} />
    </div>
  );
}

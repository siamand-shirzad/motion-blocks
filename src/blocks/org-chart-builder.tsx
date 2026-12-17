// Org chart builder: people cards in a tidy tree. Drag a card onto another one to
// re-parent it (the target lights up with a dashed ring; let go elsewhere and the card
// floats back), collapse a subtree into a headcount badge, add a report from the "+"
// under the selected card, and flip the layout between top-down and left-to-right with
// an animated reflow. Search highlights matching people and glides the view to the first.
// Pan with space+drag, the middle button, a trackpad scroll or by dragging the background;
// zoom with ctrl/cmd+wheel or a pinch; fit, minimap, undo/redo, SVG export.
// Keys: arrows walk the tree, Tab adds a report, Enter / double-click edits, C collapses,
// Delete removes (their reports move up), Ctrl+D duplicates, Ctrl+Z / Ctrl+Shift+Z undo / redo.
// A polite live region announces changes. The canvas is left-to-right; toolbars use logical
// sides. Motion calms down with reduced motion.

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Download, Maximize, Minus, Plus, Redo2, Undo2, ChevronDown, Search, Trash, Rows3, Columns3 } from "lucide-react";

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

function useCamera(minK: number, maxK: number, getBounds: () => Rect | null, onPinchStart?: () => void) {
  const box = useRef<HTMLDivElement>(null);
  const pinchStartRef = useRef(onPinchStart);
  pinchStartRef.current = onPinchStart;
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
        pinchStartRef.current?.();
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
    lastEdit.current = 0;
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
    lastEdit.current = 0;
    set(p);
    bump((n) => n + 1);
    return true;
  }, [set]);
  const redo = useCallback(() => {
    const f = future.current.pop();
    if (f === undefined) return false;
    past.current.push(ref.current);
    lastEdit.current = 0;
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
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
/** Replaces var(--token) with the resolved colour so an exported file stands alone. */
function resolveVars(s: string, el: Element) {
  const cs = getComputedStyle(el);
  return s.replace(/var\(--([\w-]+)\)/g, (_, n: string) => cs.getPropertyValue("--" + n).trim() || "currentColor");
}
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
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


export type Person = { id: string; parent: string | null; name: string; role: string; dept: number; collapsed?: boolean };
type Pos = { x: number; y: number; depth: number; hidden: number; hasKids: boolean };
const CW = 188;
const CH = 64;
const deptColor = (d: number) => `var(--chart-${(d % 5) + 1})`;
const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";

let uid = 0;
const nid = () => `p${Date.now().toString(36)}${(uid++).toString(36)}`;
const descendants = (doc: Person[], id: string) => {
  const out = new Set<string>();
  const walk = (p: string) => doc.filter((t) => t.parent === p).forEach((t) => (out.add(t.id), walk(t.id)));
  walk(id);
  return out;
};

function layout(doc: Person[], dir: "down" | "right", gapA: number, gapB: number): Map<string, Pos> {
  const out = new Map<string, Pos>();
  const root = doc.find((p) => p.parent === null);
  if (!root) return out;
  const a = dir === "down" ? CW : CH; // size along the sibling axis
  const b = dir === "down" ? CH : CW; // size along the depth axis
  const kids = (id: string) => doc.filter((p) => p.parent === id);
  const count = (id: string): number => kids(id).reduce((n, k) => n + 1 + count(k.id), 0);
  const slot = (p: Person): number => (p.collapsed ? a + gapA : Math.max(a + gapA, kids(p.id).reduce((n, k) => n + slot(k), 0)));
  const place = (p: Person, depth: number, start: number) => {
    const s = slot(p);
    const c = start + s / 2;
    const d = depth * (b + gapB);
    out.set(p.id, { x: dir === "down" ? c : d, y: dir === "down" ? d : c, depth, hidden: p.collapsed ? count(p.id) : 0, hasKids: kids(p.id).length > 0 });
    if (p.collapsed) return;
    let o = start + (s - kids(p.id).reduce((n, k) => n + slot(k), 0)) / 2;
    for (const k of kids(p.id)) {
      place(k, depth + 1, o);
      o += slot(k);
    }
  };
  place(root, 0, 0);
  return out;
}

/**
 * Open every collapsed ancestor of `id` and return where that person sits afterwards.
 * Hidden people are absent from the current layout, so the camera has to use this
 * freshly opened tree rather than the layout from before the search.
 */
export function revealSearchMatch(doc: Person[], id: string, dir: "down" | "right", spacing: number, levelGap: number): { people: Person[]; at: { x: number; y: number } | null } {
  const hidden = new Set<string>();
  let cur = doc.find((p) => p.id === id)?.parent ?? null;
  while (cur) {
    const par = doc.find((p) => p.id === cur);
    if (!par) break;
    if (par.collapsed) hidden.add(par.id);
    cur = par.parent;
  }
  const people = hidden.size ? doc.map((p) => (hidden.has(p.id) ? { ...p, collapsed: false } : p)) : doc;
  const pos = layout(people, dir, spacing, dir === "down" ? levelGap : levelGap * 0.8).get(id);
  return { people, at: pos ? { x: pos.x, y: pos.y } : null };
}

const link = (p: Pos, c: Pos, dir: "down" | "right") => {
  if (dir === "down") {
    const y0 = p.y + CH / 2;
    const y1 = c.y - CH / 2;
    const m = (y0 + y1) / 2;
    return `M${p.x},${y0} C${p.x},${m} ${c.x},${m} ${c.x},${y1}`;
  }
  const x0 = p.x + CW / 2;
  const x1 = c.x - CW / 2;
  const m = (x0 + x1) / 2;
  return `M${x0},${p.y} C${m},${p.y} ${m},${c.y} ${x1},${c.y}`;
};

function samplePeople(): Person[] {
  const P = (id: string, parent: string | null, name: string, role: string, dept: number, collapsed?: boolean): Person => ({ id, parent, name, role, dept, collapsed });
  return [
    P("maya", null, "Maya Chen", "Chief Executive", 0),
    P("daniel", "maya", "Daniel Okafor", "Chief Technology Officer", 1),
    P("priya", "daniel", "Priya Nair", "Engineering Manager, Platform", 1, true),
    P("tom", "priya", "Tom Weber", "Backend Engineer", 1),
    P("aisha", "priya", "Aisha Rahman", "Frontend Engineer", 1),
    P("ken", "priya", "Ken Ito", "Site Reliability", 1),
    P("lucas", "daniel", "Lucas Moreau", "Engineering Manager, Apps", 1, true),
    P("sara", "lucas", "Sara Lindqvist", "Mobile Engineer", 1),
    P("jo", "lucas", "Jo Park", "QA Lead", 1),
    P("sofia", "maya", "Sofia Marin", "Chief Product Officer", 2),
    P("noah", "sofia", "Noah Fischer", "Head of Design", 2, true),
    P("ellie", "noah", "Ellie Brooks", "Product Designer", 2),
    P("ravi", "noah", "Ravi Patel", "UX Researcher", 2),
    P("hana", "sofia", "Hana Kim", "Senior Product Manager", 2),
    P("liam", "maya", "Liam Walsh", "Chief Revenue Officer", 3),
    P("grace", "liam", "Grace Turner", "Account Executive", 3),
    P("omar", "liam", "Omar Haddad", "Account Executive", 3),
    P("elena", "maya", "Elena Petrova", "Chief Operating Officer", 4),
    P("chris", "elena", "Chris Adler", "People Lead", 4),
    P("yuki", "elena", "Yuki Tanaka", "Finance Lead", 4),
  ];
}

export type OrgChartBuilderProps = {
  defaultValue?: Person[];
  onChange?: (people: Person[]) => void;
  /** Starting layout direction. */
  direction?: "down" | "right";
  /** Space between sibling cards, in px. */
  spacing?: number;
  /** Space between levels, in px. */
  levelGap?: number;
  sound?: boolean;
  className?: string;
};

export function OrgChartBuilder({ defaultValue, onChange, direction = "down", spacing = 24, levelGap = 64, sound = true, className }: OrgChartBuilderProps) {
  const [initial] = useState<Person[]>(() => defaultValue ?? samplePeople());
  const h = useHistory<Person[]>(initial);
  const doc = h.doc;
  const rootId = doc.find((p) => p.parent === null)?.id ?? doc[0]?.id ?? null;
  const [dir, setDir] = useState(direction);
  useEffect(() => setDir(direction), [direction]);
  const lay = useMemo(() => layout(doc, dir, spacing, dir === "down" ? levelGap : levelGap * 0.8), [doc, dir, spacing, levelGap]);
  const layRef = useRef(lay);
  layRef.current = lay;
  const cancelDragRef = useRef<() => void>(() => {});
  const cam = useCamera(0.08, 2.5, () => {
    const ps = [...layRef.current.values()];
    if (!ps.length) return null;
    const x0 = Math.min(...ps.map((p) => p.x)) - CW / 2;
    const y0 = Math.min(...ps.map((p) => p.y)) - CH / 2;
    return { x: x0, y: y0, w: Math.max(...ps.map((p) => p.x)) + CW / 2 - x0, h: Math.max(...ps.map((p) => p.y)) + CH / 2 - y0 };
  }, () => cancelDragRef.current());
  const track = useTracker();
  const tween = useTween();
  const snd = (n: SoundName, v?: number) => sound && playSound(n, v);
  const rootRef = useRef<HTMLDivElement>(null);
  const [sel, setSel] = useState<string | null>(() => initial.find((p) => p.parent === null)?.id ?? initial[0]?.id ?? null);
  const [editing, setEditing] = useState<{ id: string; fresh: boolean } | null>(null);
  const [drag, setDrag] = useState<{ id: string; dx: number; dy: number; over: string | null } | null>(null);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const formRef = useRef<HTMLDivElement>(null);
  const endingEdit = useRef(false);

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else onChangeRef.current?.(doc);
  }, [doc]);
  useEffect(() => {
    if (sel && !doc.some((p) => p.id === sel)) setSel(rootId);
  }, [doc, sel, rootId]);

  const [shown, setShown] = useState<Record<string, { x: number; y: number }>>(() => Object.fromEntries([...lay].map(([id, p]) => [id, { x: p.x, y: p.y }])));
  const shownRef = useRef(shown);
  const retween = useCallback(() => {
    const to = layRef.current;
    const from: Record<string, { x: number; y: number }> = {};
    to.forEach((p, id) => {
      const par = h.ref.current.find((t) => t.id === id)?.parent;
      const pp = par ? (shownRef.current[par] ?? to.get(par)) : undefined;
      from[id] = shownRef.current[id] ?? (pp ? { x: pp.x, y: pp.y } : { x: p.x, y: p.y });
    });
    tween((t) => {
      const next: Record<string, { x: number; y: number }> = {};
      to.forEach((p, id) => (next[id] = { x: from[id].x + (p.x - from[id].x) * t, y: from[id].y + (p.y - from[id].y) * t }));
      shownRef.current = next;
      setShown(next);
    }, 560);
  }, [h.ref, tween]);
  useEffect(retween, [lay, retween]);
  const at = (id: string) => shown[id] ?? lay.get(id)!;

  const q = query.trim().toLowerCase();
  const matches = useMemo(() => (q ? new Set(doc.filter((p) => (p.name + " " + p.role).toLowerCase().includes(q)).map((p) => p.id)) : null), [doc, q]);
  useEffect(() => {
    if (!matches?.size) return;
    // A match inside a collapsed branch is revealed, then the camera goes to them.
    // The pre-search layout has no position for a hidden person, so glide from the opened tree.
    const id = [...matches][0];
    const opened = revealSearchMatch(h.ref.current, id, dir, spacing, levelGap);
    if (opened.people !== h.ref.current) h.set(opened.people);
    if (opened.at) {
      const k = Math.max(cam.camRef.current.k, 0.85);
      cam.glide({ k, x: cam.size.w / 2 - opened.at.x * k, y: (cam.size.h - 40) / 2 - opened.at.y * k });
    }
    // Only the query should move the camera, not every later edit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, matches?.size]);

  const kidsOf = (id: string) => doc.filter((p) => p.parent === id);
  const beginEdit = (id: string, fresh: boolean) => {
    endingEdit.current = false;
    setEditing({ id, fresh });
  };
  const addReport = (parent: string | null) => {
    if (!parent || !doc.some((p) => p.id === parent)) return;
    const id = nid();
    const dept = doc.find((p) => p.id === parent)?.dept ?? 0;
    h.commit((d) => [...d.map((p) => (p.id === parent && p.collapsed ? { ...p, collapsed: false } : p)), { id, parent, name: "New person", role: "Role", dept }]);
    setSel(id);
    beginEdit(id, true);
    snd("pop");
  };
  const remove = (id: string | null) => {
    const me = id ? doc.find((p) => p.id === id) : undefined;
    if (!me?.parent) return;
    h.commit((d) => d.filter((p) => p.id !== id).map((p) => (p.parent === id ? { ...p, parent: me.parent } : p)));
    setSel(me.parent);
    setStatus(`${me.name} removed; their reports now report to ${doc.find((p) => p.id === me.parent)?.name}`);
    snd("delete");
  };
  const duplicate = (id: string | null) => {
    const me = id ? doc.find((p) => p.id === id) : undefined;
    if (!me?.parent) return;
    const copy = nid();
    h.commit((d) => [...d, { ...me, id: copy, collapsed: false }]);
    setSel(copy);
    snd("pop");
  };
  const toggle = (id: string) => {
    h.commit((d) => d.map((p) => (p.id === id ? { ...p, collapsed: !p.collapsed } : p)));
    snd(doc.find((p) => p.id === id)?.collapsed ? "open" : "close");
  };
  const commitEdit = (refocus = true) => {
    const e = editing;
    const el = formRef.current;
    if (!e || !el) return;
    const [n, r] = Array.from(el.querySelectorAll("input")).map((i) => i.value.trim());
    endingEdit.current = true;
    setEditing(null);
    if (n) {
      h.edit((d) => d.map((p) => (p.id === e.id ? { ...p, name: n, role: r || p.role } : p)));
      snd("type");
    } else if (e.fresh) h.undo();
    if (refocus) rootRef.current?.focus();
  };
  const cancelEdit = () => {
    const wasFresh = editing?.fresh;
    endingEdit.current = true;
    setEditing(null);
    if (wasFresh) h.undo();
    rootRef.current?.focus();
  };

  const startDrag = (e: React.PointerEvent, id: string) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest("[data-nodrag]")) return;
    e.stopPropagation();
    rootRef.current?.focus();
    setSel(id);
    snd("select");
    const me = doc.find((p) => p.id === id);
    if (!me?.parent) return;
    const sub = descendants(doc, id);
    sub.add(id);
    const sx = e.clientX;
    const sy = e.clientY;
    let moving = false;
    let cancelled = false;
    let lastOver: string | null = null;
    let activeDrag: { dx: number; dy: number; over: string | null } | null = null;
    cancelDragRef.current = () => {
      cancelled = true;
      activeDrag = null;
      setDrag(null);
    };
    const hit = (m: PointerEvent) => {
      const w = cam.toWorld(m.clientX, m.clientY);
      for (const [oid, p] of layRef.current) if (!sub.has(oid) && Math.abs(w.x - p.x) < CW / 2 + 4 && Math.abs(w.y - p.y) < CH / 2 + 4) return oid;
      return null;
    };
    track(
      (m) => {
        if (cancelled || cam.busy()) return;
        const k = cam.camRef.current.k;
        if (!moving && Math.hypot(m.clientX - sx, m.clientY - sy) < 6) return;
        moving = true;
        const over = hit(m);
        if (over !== lastOver && over) snd("tick", 0.6);
        lastOver = over;
        const dx = (m.clientX - sx) / k;
        const dy = (m.clientY - sy) / k;
        activeDrag = { dx, dy, over };
        setDrag({ id, dx, dy, over });
      },
      (u, wasCancelled) => {
        cancelDragRef.current = () => {};
        if (cancelled) return;
        const d = activeDrag;
        if (!moving || !d) return;
        const over = wasCancelled ? null : hit(u);
        setDrag(null);
        // Freeze the subtree where it was let go so the next tween starts from there.
        const dropped = { ...shownRef.current };
        sub.forEach((sid) => {
          const p = layRef.current.get(sid);
          if (p) dropped[sid] = { x: p.x + d.dx, y: p.y + d.dy };
        });
        shownRef.current = dropped;
        setShown(dropped);
        if (over && over !== me.parent) {
          h.commit((d) => d.map((p) => (p.id === id ? { ...p, parent: over } : p.id === over ? { ...p, collapsed: false } : p)));
          setStatus(`${me.name} now reports to ${h.ref.current.find((p) => p.id === over)?.name}`);
          snd("drop");
        } else {
          retween();
        }
      },
    );
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (cam.keyDown(e) || isTyping(e.target)) return;
    const t = e.target as HTMLElement;
    const inControl = t !== e.currentTarget && !!t.closest("button, a, input, select, textarea, [contenteditable='true']");
    const mod = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();
    if (mod && key === "z") {
      e.preventDefault();
      (e.shiftKey ? h.redo() : h.undo()) && snd("tap");
      return;
    }
    if (mod && key === "y") {
      e.preventDefault();
      h.redo() && snd("tap");
      return;
    }
    // Leave toolbar buttons, links and fields their native keys (Tab, Enter, Space, arrows).
    if (inControl) return;
    if (e.key === "Escape") {
      setQuery("");
      if (rootId) setSel(rootId);
      return;
    }
    const me = sel ? doc.find((p) => p.id === sel) : undefined;
    if (!me || !sel) return;
    if (mod && key === "d") (e.preventDefault(), duplicate(sel));
    else if (e.key === "Tab" && !e.shiftKey) (e.preventDefault(), addReport(sel));
    else if (e.key === "Enter" || e.key === "F2") (e.preventDefault(), beginEdit(sel, false));
    else if (e.key === "Delete" || e.key === "Backspace") (e.preventDefault(), remove(sel));
    else if (key === "c" && !mod) (e.preventDefault(), kidsOf(sel).length && toggle(sel));
    else if (e.key.startsWith("Arrow")) {
      e.preventDefault();
      const fwd = dir === "down" ? "ArrowDown" : "ArrowRight";
      const back = dir === "down" ? "ArrowUp" : "ArrowLeft";
      let next: string | undefined;
      if (e.key === fwd) {
        if (me.collapsed && kidsOf(sel).length) toggle(sel);
        next = kidsOf(sel)[0]?.id;
      } else if (e.key === back) next = me.parent ?? undefined;
      else {
        const sibs = me.parent ? kidsOf(me.parent) : [];
        const i = sibs.findIndex((s) => s.id === sel);
        const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1;
        next = sibs[i + step]?.id;
      }
      if (next) (setSel(next), snd("select"), setStatus(doc.find((p) => p.id === next)?.name ?? ""));
    }
  };

  const exportSvg = () => {
    const ps = [...lay.values()];
    if (!ps.length) return;
    const x0 = Math.min(...ps.map((p) => p.x)) - CW / 2 - 40;
    const y0 = Math.min(...ps.map((p) => p.y)) - CH / 2 - 40;
    const W = Math.max(...ps.map((p) => p.x)) + CW / 2 + 40 - x0;
    const H = Math.max(...ps.map((p) => p.y)) + CH / 2 + 40 - y0;
    const lines = doc.filter((p) => p.parent && lay.has(p.id) && lay.has(p.parent)).map((p) => `<path d="${link(lay.get(p.parent!)!, lay.get(p.id)!, dir)}" fill="none" stroke="var(--border)" stroke-width="2"/>`);
    const cards = doc.filter((p) => lay.has(p.id)).map((p) => {
      const l = lay.get(p.id)!;
      const c = deptColor(p.dept);
      return `<g><rect x="${l.x - CW / 2}" y="${l.y - CH / 2}" width="${CW}" height="${CH}" rx="14" fill="var(--card)" stroke="var(--border)"/><circle cx="${l.x - CW / 2 + 32}" cy="${l.y}" r="19" fill="color-mix(in oklch, ${c} 28%, var(--card))" stroke="${c}"/><text x="${l.x - CW / 2 + 32}" y="${l.y}" text-anchor="middle" dominant-baseline="central" font-size="12" font-weight="700" fill="var(--foreground)">${esc(initials(p.name))}</text><text x="${l.x - CW / 2 + 60}" y="${l.y - 7}" font-size="13" font-weight="600" fill="var(--foreground)">${esc(p.name)}</text><text x="${l.x - CW / 2 + 60}" y="${l.y + 11}" font-size="10.5" fill="var(--muted-foreground)">${esc(p.role.length > 22 ? p.role.slice(0, 21) + "…" : p.role)}</text></g>`;
    });
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0} ${y0} ${W} ${H}" width="${W}" height="${H}" font-family="Inter, system-ui, sans-serif"><rect x="${x0}" y="${y0}" width="${W}" height="${H}" fill="var(--background)"/>${lines.join("")}${cards.join("")}</svg>`;
    download("org-chart.svg", resolveVars(svg, rootRef.current!), "image/svg+xml");
    snd("success");
    setStatus("Exported org-chart.svg");
  };

  const sub = drag ? new Set([...descendants(doc, drag.id), drag.id]) : null;
  const k = cam.cam.k;
  const items = [...lay.values()].map((p) => ({ x: p.x - CW / 2, y: p.y - CH / 2, w: CW, h: CH }));
  const off = (id: string) => (sub?.has(id) && drag ? { dx: drag.dx, dy: drag.dy } : { dx: 0, dy: 0 });

  return (
    <div
      ref={rootRef}
      role="application"
      aria-label="Org chart builder"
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
          rootRef.current?.focus();
          cam.beginPan(e);
        }}
        className={cn("absolute inset-0 touch-none", cam.panning ? "cursor-grabbing" : cam.space ? "cursor-grab" : "cursor-default")}
      >
        <div aria-hidden className="pointer-events-none absolute inset-0" style={dotGrid(cam.cam)} />
        <div className="absolute start-0 top-0 origin-top-left" style={{ transform: `translate(${cam.cam.x}px, ${cam.cam.y}px) scale(${k})` }}>
          <svg className="pointer-events-none absolute start-0 top-0 overflow-visible" width={1} height={1} aria-hidden>
            {doc.map((p) => {
              const c = lay.get(p.id);
              const par = p.parent ? lay.get(p.parent) : undefined;
              if (!c || !par) return null;
              const a = at(p.parent!);
              const b = at(p.id);
              const oa = off(p.parent!);
              const ob = off(p.id);
              const dim = matches && !(matches.has(p.id) || matches.has(p.parent!));
              return <path key={p.id} d={link({ ...par, x: a.x + oa.dx, y: a.y + oa.dy }, { ...c, x: b.x + ob.dx, y: b.y + ob.dy }, dir)} fill="none" style={{ stroke: "color-mix(in oklch, var(--foreground) 22%, transparent)", opacity: dim ? 0.3 : 1 }} strokeWidth={2} strokeLinecap="round" />;
            })}
          </svg>
          <AnimatePresence>
            {doc.map((p) => {
              const l = lay.get(p.id);
              if (!l) return null;
              const pos = at(p.id);
              const o = off(p.id);
              const on = sel === p.id;
              const target = drag?.over === p.id;
              const dim = matches && !matches.has(p.id);
              const hit = matches?.has(p.id);
              const c = deptColor(p.dept);
              const isEditing = editing?.id === p.id;
              return (
                <motion.div
                  key={p.id}
                  role="button"
                  tabIndex={-1}
                  aria-label={`${p.name}, ${p.role}${p.collapsed ? `, ${l.hidden} reports hidden` : ""}`}
                  onPointerDown={(e) => startDrag(e, p.id)}
                  onDoubleClick={(e) => {
                    if ((e.target as HTMLElement).closest("[data-nodrag]")) return;
                    beginEdit(p.id, false);
                  }}
                  initial={{ opacity: 0, scale: 0.6 }}
                  animate={{ opacity: dim ? 0.3 : 1, scale: target ? 1.07 : 1 }}
                  exit={{ opacity: 0, scale: 0.5, transition: { duration: 0.18 } }}
                  transition={{ type: "spring", stiffness: 380, damping: 26, delay: drag ? 0 : l.depth * 0.05 }}
                  style={{
                    left: pos.x + o.dx - CW / 2,
                    top: pos.y + o.dy - CH / 2,
                    width: CW,
                    height: CH,
                    zIndex: sub?.has(p.id) ? 30 : on ? 10 : 1,
                    boxShadow: target ? `0 0 0 4px color-mix(in oklch, var(--primary) 30%, transparent)` : hit ? `0 0 0 3px color-mix(in oklch, var(--warning) 70%, transparent)` : on ? "0 0 0 3px color-mix(in oklch, var(--ring) 55%, transparent)" : undefined,
                  }}
                  className={cn("group absolute flex items-center gap-2.5 rounded-2xl border bg-card px-3 shadow-card", p.parent ? "cursor-grab" : "cursor-default", drag?.id === p.id && "cursor-grabbing shadow-raised", target && "border-dashed border-primary")}
                >
                  <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold" style={{ background: `color-mix(in oklch, ${c} 24%, var(--card))`, borderColor: c }}>
                    {initials(p.name)}
                  </span>
                  {isEditing ? (
                    <div
                      ref={formRef}
                      data-nodrag
                      className="min-w-0 flex-1"
                      onBlur={(e) => {
                        if (e.currentTarget.contains(e.relatedTarget)) return;
                        if (endingEdit.current) {
                          endingEdit.current = false;
                          return;
                        }
                        const next = e.relatedTarget as Node | null;
                        commitEdit(!next || !rootRef.current?.contains(next));
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          endingEdit.current = true;
                          commitEdit(true);
                        } else if (e.key === "Escape") {
                          e.stopPropagation();
                          cancelEdit();
                        }
                      }}
                    >
                      <input autoFocus aria-label="Name" defaultValue={p.name} onFocus={(e) => e.currentTarget.select()} className="block w-full bg-transparent text-[13px] font-semibold outline-none" />
                      <input aria-label="Role" defaultValue={p.role} className="block w-full bg-transparent text-[10.5px] text-muted-foreground outline-none" />
                    </div>
                  ) : (
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-semibold leading-tight">{p.name}</span>
                      <span className="block truncate text-[10.5px] leading-tight text-muted-foreground">{p.role}</span>
                    </span>
                  )}
                  <span aria-hidden className="absolute inset-y-3 start-0 w-1 rounded-e-full" style={{ background: c }} />
                  {l.hasKids && (
                    <button
                      type="button"
                      data-nodrag
                      aria-label={p.collapsed ? `Expand ${p.name}'s team` : `Collapse ${p.name}'s team`}
                      aria-expanded={!p.collapsed}
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => toggle(p.id)}
                      style={dir === "down" ? { bottom: -12, left: CW / 2 - 12 } : { right: -12, top: CH / 2 - 12 }}
                      className={cn("absolute flex size-6 items-center justify-center rounded-full border bg-card text-[10px] font-semibold tabular-nums shadow-card transition-transform hover:scale-110", FOCUS)}
                    >
                      {p.collapsed ? l.hidden : <ChevronDown className={cn("size-3.5", dir === "right" && "-rotate-90")} />}
                    </button>
                  )}
                  {on && !isEditing && (
                    <motion.button
                      type="button"
                      data-nodrag
                      aria-label={`Add a report to ${p.name}`}
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => addReport(p.id)}
                      style={dir === "down" ? { bottom: l.hasKids ? -12 : -12, left: l.hasKids ? CW / 2 + 16 : CW / 2 - 12 } : { right: l.hasKids ? -12 : -12, top: l.hasKids ? CH / 2 + 16 : CH / 2 - 12 }}
                      className={cn("absolute flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-raised", FOCUS)}
                    >
                      <Plus className="size-3.5" />
                    </motion.button>
                  )}
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      </div>

      <Hint>Drag a card onto another to change who they report to · Tab adds a report</Hint>
      <Minimap items={items} cam={cam.cam} size={cam.size} onGo={(x, y) => cam.setCam({ ...cam.camRef.current, x: cam.size.w / 2 - x * k, y: cam.size.h / 2 - y * k })} />

      <Dock label="Org chart tools">
        <label className="flex h-10 items-center gap-1.5 rounded-xl bg-muted/70 px-2.5 text-muted-foreground focus-within:ring-[3px] focus-within:ring-ring/50">
          <Search className="size-4 shrink-0" />
          <input
            type="search"
            aria-label="Find a person"
            placeholder="Find…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && (setQuery(""), rootRef.current?.focus())}
            className="w-20 bg-transparent text-xs text-foreground outline-none placeholder:text-muted-foreground @sm:w-28"
          />
        </label>
        <Btn label="Add report (Tab)" disabled={!sel || !doc.some((p) => p.id === sel)} onClick={() => addReport(sel)}>
          <Plus className="size-4" />
        </Btn>
        <Btn label={dir === "down" ? "Lay out left to right" : "Lay out top down"} onClick={() => (setDir((d) => (d === "down" ? "right" : "down")), snd("whoosh"))}>
          {dir === "down" ? <Columns3 className="size-4" /> : <Rows3 className="size-4" />}
        </Btn>
        <Btn label="Remove person" disabled={!sel || !doc.find((p) => p.id === sel)?.parent} onClick={() => remove(sel)} className="@max-sm:hidden">
          <Trash className="size-4" />
        </Btn>
        <Sep />
        <HistoryButtons h={h} onSound={snd} />
        <Sep />
        <ZoomButtons k={k} onIn={() => cam.zoomStep(1.25)} onOut={() => cam.zoomStep(0.8)} onFit={() => cam.fit()} onReset={() => cam.zoomStep(1, 1)} />
        <Sep />
        <Btn label="Export SVG" disabled={!lay.size} onClick={exportSvg}>
          <Download className="size-4" />
        </Btn>
      </Dock>
      <p className="sr-only" role="status" aria-live="polite">
        {status}
      </p>
    </div>
  );
}

// Signature: a signature pad that feels like ink. Strokes are smoothed into
// curves and thin out when you move fast and swell when you slow down, like a
// real pen. Undo removes the last stroke, Clear empties the pad and Replay
// redraws the signature stroke by stroke at the speed it was written. Keyboard
// and screen-reader users can type their name instead in the field below; the
// typed name is shown in a script face. The canvas follows its container's
// size and the device pixel ratio, and redraws when the theme changes. With
// reduced motion, Replay shows the finished signature at once.

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Eraser, Play, Undo2 } from "lucide-react";

import { cn } from "@/lib/cn";

export type SignatureProps = {
  /** Nib width at rest, in px. */
  weight?: number;
  /** How much the line is smoothed, 0 to 100. */
  smoothing?: number;
  /** Ink colour from the theme. */
  ink?: "foreground" | "primary";
  label?: string;
  onChange?: (signed: boolean) => void;
  className?: string;
};

type Pt = { x: number; y: number; t: number; w: number };

export function Signature({ weight = 3, smoothing = 55, ink = "foreground", label = "Signature", onChange, className }: SignatureProps) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Pt[][]>([]);
  const current = useRef<Pt[] | null>(null);
  const replayRaf = useRef(0);
  const [count, setCount] = useState(0);
  const [typed, setTyped] = useState("");
  const [replaying, setReplaying] = useState(false);
  const cfg = useRef({ weight, smoothing, ink });
  cfg.current = { weight, smoothing, ink };

  const ctx = () => canvas.current?.getContext("2d") ?? null;
  const colour = () => (canvas.current ? getComputedStyle(canvas.current).getPropertyValue(`--${cfg.current.ink}`).trim() || "currentColor" : "currentColor");

  /** Draw the segment ending at point i of a stroke: a quadratic curve between midpoints, widths blended. */
  const segment = (c: CanvasRenderingContext2D, pts: Pt[], i: number) => {
    if (i === 0) {
      c.beginPath();
      c.arc(pts[0].x, pts[0].y, pts[0].w / 2, 0, Math.PI * 2);
      c.fill();
      return;
    }
    const a = pts[i - 2] ?? pts[i - 1];
    const b = pts[i - 1];
    const p = pts[i];
    const m1 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const m2 = { x: (b.x + p.x) / 2, y: (b.y + p.y) / 2 };
    c.lineWidth = (b.w + p.w) / 2;
    c.beginPath();
    c.moveTo(m1.x, m1.y);
    c.quadraticCurveTo(b.x, b.y, m2.x, m2.y);
    c.stroke();
  };

  const prep = (c: CanvasRenderingContext2D) => {
    const ink = colour();
    c.strokeStyle = ink;
    c.fillStyle = ink;
    c.lineCap = "round";
    c.lineJoin = "round";
  };

  const redraw = useCallback((upTo?: { stroke: number; point: number }) => {
    const c = ctx();
    const el = canvas.current;
    if (!c || !el) return;
    c.clearRect(0, 0, el.width, el.height);
    prep(c);
    strokes.current.forEach((pts, s) => {
      if (upTo && s > upTo.stroke) return;
      const last = upTo && s === upTo.stroke ? upTo.point : pts.length - 1;
      for (let i = 0; i <= last; i++) segment(c, pts, i);
    });
  }, []);

  // Size to the container at device resolution; redraw on resize and on theme changes.
  useEffect(() => {
    const el = canvas.current;
    const box = wrap.current;
    if (!el || !box) return;
    const fit = () => {
      const dpr = window.devicePixelRatio || 1;
      const { width, height } = box.getBoundingClientRect();
      el.width = Math.round(width * dpr);
      el.height = Math.round(height * dpr);
      el.style.width = `${width}px`;
      el.style.height = `${height}px`;
      ctx()?.setTransform(dpr, 0, 0, dpr, 0, 0);
      redraw();
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    const mo = new MutationObserver(() => redraw());
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style", "data-theme"] });
    return () => {
      ro.disconnect();
      mo.disconnect();
      cancelAnimationFrame(replayRaf.current);
    };
  }, [redraw]);
  useEffect(() => redraw(), [ink, redraw]);

  const local = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const onPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (replaying || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = local(e);
    const pressure = e.pointerType === "pen" && e.pressure > 0 ? 0.6 + e.pressure : 1;
    current.current = [{ ...p, t: e.timeStamp, w: cfg.current.weight * pressure }];
    strokes.current.push(current.current);
    const c = ctx();
    if (c) {
      prep(c);
      segment(c, current.current, 0);
    }
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const pts = current.current;
    if (!pts) return;
    const events = e.nativeEvent.getCoalescedEvents?.() ?? [e.nativeEvent];
    const r = e.currentTarget.getBoundingClientRect();
    const c = ctx();
    if (c) prep(c);
    for (const ev of events) {
      const last = pts[pts.length - 1];
      const raw = { x: ev.clientX - r.left, y: ev.clientY - r.top };
      // Low-pass the pointer: more smoothing trails the finger a little more.
      const k = 1 - (cfg.current.smoothing / 100) * 0.7;
      const x = last.x + (raw.x - last.x) * k;
      const y = last.y + (raw.y - last.y) * k;
      const dist = Math.hypot(x - last.x, y - last.y);
      if (dist < 0.6) continue;
      const dt = Math.max(1, ev.timeStamp - last.t);
      const speed = dist / dt; // px per ms
      const base = cfg.current.weight * (ev.pointerType === "pen" && ev.pressure > 0 ? 0.6 + ev.pressure : 1);
      const target = base * Math.max(0.35, Math.min(1.35, 1.35 - speed * 0.45));
      pts.push({ x, y, t: ev.timeStamp, w: last.w + (target - last.w) * 0.35 });
      if (c) segment(c, pts, pts.length - 1);
    }
  };
  const onPointerUp = () => {
    if (!current.current) return;
    current.current = null;
    setCount(strokes.current.length);
    onChange?.(true);
  };

  const undo = () => {
    strokes.current.pop();
    redraw();
    setCount(strokes.current.length);
    onChange?.(strokes.current.length > 0 || typed.trim() !== "");
  };
  const clear = () => {
    strokes.current = [];
    redraw();
    setCount(0);
    setTyped("");
    onChange?.(false);
  };
  const replay = () => {
    const all = strokes.current;
    if (!all.length) return;
    cancelAnimationFrame(replayRaf.current);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return redraw();
    // A flat timeline of the original timings, with short pauses between strokes.
    const timeline: { stroke: number; point: number; at: number }[] = [];
    let clock = 0;
    all.forEach((pts, s) => {
      pts.forEach((p, i) => {
        if (i > 0) clock += Math.min(60, p.t - pts[i - 1].t);
        timeline.push({ stroke: s, point: i, at: clock });
      });
      clock += 140;
    });
    setReplaying(true);
    const start = performance.now();
    const tick = (now: number) => {
      const elapsed = now - start;
      let idx = timeline.findIndex((f) => f.at > elapsed);
      if (idx === -1) idx = timeline.length;
      if (idx === 0) {
        const c = ctx();
        if (c && canvas.current) c.clearRect(0, 0, canvas.current.width, canvas.current.height);
      } else redraw(timeline[idx - 1]);
      if (idx < timeline.length) replayRaf.current = requestAnimationFrame(tick);
      else setReplaying(false);
    };
    replayRaf.current = requestAnimationFrame(tick);
  };

  const empty = count === 0 && typed.trim() === "";
  const tool = "inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";
  return (
    <div className={cn("flex w-80 max-w-full flex-col gap-2", className)}>
      <div ref={wrap} className="relative h-36 overflow-hidden rounded-xl border bg-card shadow-card">
        <canvas
          ref={canvas}
          role="img"
          aria-label={count ? `${label}: drawn signature with ${count} ${count === 1 ? "stroke" : "strokes"}` : `${label} pad, empty`}
          className={cn("absolute inset-0 touch-none", typed ? "opacity-0" : "cursor-crosshair")}
          onPointerDown={typed ? undefined : onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        />
        {typed && (
          <p className="pointer-events-none absolute inset-x-6 bottom-9 truncate text-center text-4xl italic" style={{ fontFamily: "'Segoe Script', 'Brush Script MT', 'Snell Roundhand', cursive", color: `var(--${ink})` }}>
            {typed}
          </p>
        )}
        <div className="pointer-events-none absolute inset-x-6 bottom-8 flex items-end gap-2 border-b border-dashed border-muted-foreground/40 pb-1">
          <span className="text-sm text-muted-foreground">×</span>
        </div>
        <AnimatePresence>
          {empty && (
            <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-sm text-muted-foreground">
              Sign here
            </motion.span>
          )}
        </AnimatePresence>
      </div>
      <div className="flex items-center gap-1">
        <input
          value={typed}
          onChange={(e) => {
            setTyped(e.target.value);
            onChange?.(e.target.value.trim() !== "" || strokes.current.length > 0);
          }}
          placeholder="Or type your full name"
          aria-label={`${label}: type your full name`}
          className="h-10 min-w-0 flex-1 rounded-full border bg-card px-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
        />
        <button type="button" onClick={replay} disabled={!count || !!typed || replaying} className={tool} aria-label="Replay signature"><Play className="size-3.5" aria-hidden /></button>
        <button type="button" onClick={undo} disabled={!count || replaying} className={tool} aria-label="Undo last stroke"><Undo2 className="size-3.5" aria-hidden /></button>
        <button type="button" onClick={clear} disabled={empty || replaying} className={tool}><Eraser className="size-3.5" aria-hidden /> Clear</button>
      </div>
    </div>
  );
}

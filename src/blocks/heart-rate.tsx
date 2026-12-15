// Heart rate: a live ECG trace scrolling across a canvas, with the current BPM
// beside a heart that thumps on every beat. Each beat has its own rate (real
// hearts wander), so hovering the trace freezes it, drops a cursor and reads
// the rate of the beat under it and how long ago it was. Keyboard: focus the
// trace and the arrow keys step beat by beat; Escape resumes. The canvas
// sizes to its box at device pixel ratio, reads its colours from the theme,
// pauses when scrolled offscreen, and with reduced motion shows a still trace
// (hovering still reads beats). The trace always runs left to right.

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { motion } from "motion/react";
import { HeartPulse } from "lucide-react";

import { cn } from "@/lib/cn";

export type HeartRateProps = {
  /** Resting rate the trace wanders around. */
  bpm?: number;
  /** Seconds of trace visible across the width. */
  window?: number;
  /** Glow around the line, 0–100. */
  glow?: number;
  /** Theme colour for the trace. */
  tone?: "destructive" | "primary" | "success";
  label?: string;
  height?: number;
  className?: string;
};

type Beat = { start: number; dur: number; bpm: number };

const WAVES: [number, number, number][] = [
  // [offset s, width s, amplitude] — P, Q, R, S and T waves.
  [0.12, 0.025, 0.1],
  [0.2, 0.008, -0.12],
  [0.225, 0.011, 1],
  [0.252, 0.01, -0.28],
  [0.44, 0.045, 0.26],
];

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

export function HeartRate({ bpm = 72, window: span = 4, glow = 50, tone = "destructive", label = "Heart rate", height = 96, className }: HeartRateProps) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const beats = useRef<Beat[]>([]);
  const rand = useRef(seeded(9));
  const sim = useRef(span + 0.5); // simulated clock, seconds
  const frozen = useRef(false);
  const cursor = useRef<number | null>(null); // time under the cursor
  const [shownBpm, setShownBpm] = useState(bpm);
  const [beatKey, setBeatKey] = useState(0);
  const [reading, setReading] = useState<{ x: number; bpm: number; ago: number } | null>(null);
  const settings = useRef({ bpm, span, glow, tone });
  settings.current = { bpm, span, glow, tone };

  /** Make sure beats exist up to time t, each with a gently wandering rate. */
  const ensure = useCallback((t: number) => {
    const list = beats.current;
    let last = list[list.length - 1];
    if (!last) {
      last = { start: -1, dur: 60 / settings.current.bpm, bpm: settings.current.bpm };
      list.push(last);
    }
    while (last.start + last.dur < t) {
      const i = list.length;
      const r = Math.round(settings.current.bpm + Math.sin(i / 4) * 4 + (rand.current() - 0.5) * 6);
      last = { start: last.start + last.dur, dur: 60 / r, bpm: r };
      list.push(last);
    }
    // Forget beats far behind the window.
    while (list.length > 2 && list[1].start + list[1].dur < t - settings.current.span - 4) list.shift();
  }, []);

  const beatAt = (t: number) => beats.current.find((b) => t >= b.start && t < b.start + b.dur);

  const value = (t: number) => {
    const b = beatAt(t);
    if (!b) return 0;
    const p = t - b.start;
    let v = 0;
    for (const [o, w, a] of WAVES) v += a * Math.exp(-((p - o) ** 2) / (2 * w * w));
    return v;
  };

  const draw = useCallback(() => {
    const c = canvas.current;
    const el = wrap.current;
    if (!c || !el) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const w = el.clientWidth;
    const h = el.clientHeight;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
    }
    const css = getComputedStyle(el);
    const color = css.getPropertyValue(`--${settings.current.tone}`).trim() || "currentColor";
    const grid = css.getPropertyValue("--border").trim() || "transparent";
    const muted = css.getPropertyValue("--muted-foreground").trim() || "currentColor";
    const { span: S, glow: G } = settings.current;
    const now = sim.current;
    ensure(now + 1);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Monitor grid: a line every 0.2 s, scrolling with the trace.
    ctx.strokeStyle = grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    const first = Math.ceil((now - S) / 0.2) * 0.2;
    for (let t = first; t < now; t += 0.2) {
      const x = ((t - (now - S)) / S) * w;
      ctx.moveTo(Math.round(x) + 0.5, 0);
      ctx.lineTo(Math.round(x) + 0.5, h);
    }
    for (let y = h / 4; y < h; y += h / 4) {
      ctx.moveTo(0, Math.round(y) + 0.5);
      ctx.lineTo(w, Math.round(y) + 0.5);
    }
    ctx.stroke();

    // The trace.
    const base = h * 0.68;
    const amp = h * 0.55;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.75;
    ctx.lineJoin = "round";
    ctx.shadowColor = color;
    ctx.shadowBlur = (G / 100) * 12;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 1) {
      const t = now - S + (x / w) * S;
      const y = base - value(t) * amp;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();

    // Fade the oldest part of the trace out (an alpha mask, not a colour).
    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    const fade = ctx.createLinearGradient(0, 0, w * 0.3, 0);
    fade.addColorStop(0, "rgba(0,0,0,1)");
    fade.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, w * 0.3, h);
    ctx.restore();

    // Leading dot.
    if (!frozen.current) {
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(w - 2, base - value(now) * amp, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    // Cursor while inspecting.
    if (cursor.current !== null) {
      const b = beatAt(cursor.current);
      if (b) {
        const x0 = ((b.start - (now - S)) / S) * w;
        const x1 = ((b.start + b.dur - (now - S)) / S) * w;
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.08;
        ctx.fillRect(x0, 0, x1 - x0, h);
        ctx.globalAlpha = 1;
      }
      const x = ((cursor.current - (now - S)) / S) * w;
      ctx.strokeStyle = muted;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }, [ensure]);

  // Animation loop: runs only when visible, not frozen, and motion is allowed.
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;
    let last = 0;
    let visible = true;
    let lastBeat = -1;
    const tick = (ts: number) => {
      const dt = last ? Math.min(0.05, (ts - last) / 1000) : 0;
      last = ts;
      if (!frozen.current) {
        sim.current += dt;
        const b = beatAt(sim.current - 0.225);
        if (b && b.start !== lastBeat) {
          lastBeat = b.start;
          setShownBpm(b.bpm);
          setBeatKey((k) => k + 1);
        }
      }
      draw();
      raf = requestAnimationFrame(tick);
    };
    const start = () => {
      cancelAnimationFrame(raf);
      last = 0;
      if (visible && !reduce.matches) raf = requestAnimationFrame(tick);
      else draw();
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      start();
    });
    if (wrap.current) io.observe(wrap.current);
    const ro = new ResizeObserver(() => draw());
    if (wrap.current) ro.observe(wrap.current);
    reduce.addEventListener("change", start);
    start();
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      reduce.removeEventListener("change", start);
    };
    // beatAt reads a ref; draw is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draw]);

  // Redraw a still frame when settings change (matters with reduced motion).
  useEffect(() => draw(), [draw, bpm, span, glow, tone]);

  const inspect = (t: number) => {
    const el = wrap.current;
    if (!el) return;
    frozen.current = true;
    const now = sim.current;
    const clamped = Math.max(now - span, Math.min(now, t));
    cursor.current = clamped;
    const b = beatAt(clamped);
    const x = ((clamped - (now - span)) / span) * el.clientWidth;
    if (b) setReading({ x, bpm: b.bpm, ago: now - b.start });
    draw();
  };
  const release = () => {
    frozen.current = false;
    cursor.current = null;
    setReading(null);
    draw();
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    inspect(sim.current - span + ((e.clientX - r.left) / r.width) * span);
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") return release();
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const list = beats.current.filter((b) => b.start + 0.225 > sim.current - span && b.start + 0.225 < sim.current);
    if (!list.length) return;
    const cur = cursor.current ?? sim.current;
    const idx = list.findIndex((b) => cur >= b.start && cur < b.start + b.dur);
    const at = idx === -1 ? list.length - 1 : Math.max(0, Math.min(list.length - 1, idx + (e.key === "ArrowRight" ? 1 : -1)));
    inspect(list[at].start + 0.225);
  };

  const toneText = { destructive: "text-destructive", primary: "text-primary", success: "text-success" }[tone];
  const tipLeft = reading ? Math.min(Math.max(reading.x, 52), (wrap.current?.clientWidth ?? 0) - 52) : 0;

  return (
    <div className={cn("w-full max-w-sm rounded-xl border bg-card p-4 shadow-card", className)}>
      <div className="mb-2 flex items-center gap-2">
        <motion.span key={beatKey} className={toneText} initial={{ scale: 1.25 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 14 }}>
          <HeartPulse className="size-4" />
        </motion.span>
        <span className="text-xs text-muted-foreground">{label}</span>
        <span dir="ltr" className="ms-auto flex items-baseline gap-1">
          <span className="text-2xl font-semibold tabular-nums">{reading?.bpm ?? shownBpm}</span>
          <span className="text-[11px] text-muted-foreground">bpm</span>
        </span>
      </div>
      <div
        ref={wrap}
        dir="ltr"
        tabIndex={0}
        role="img"
        aria-label={reading ? `${reading.bpm} beats per minute, ${reading.ago.toFixed(1)} seconds ago` : `${label}: ${shownBpm} beats per minute. Focus and use arrow keys to read individual beats.`}
        className="relative touch-pan-y rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        style={{ height }}
        onPointerMove={onMove}
        onPointerDown={onMove}
        onPointerLeave={release}
        onKeyDown={onKey}
        onBlur={release}
      >
        <canvas ref={canvas} className="absolute inset-0 size-full" />
        {reading && (
          <motion.div
            className="pointer-events-none absolute top-1 -translate-x-1/2 whitespace-nowrap rounded-md border bg-popover px-2 py-1 text-[11px] tabular-nums shadow-raised"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1, left: tipLeft }}
            transition={{ type: "spring", stiffness: 700, damping: 40 }}
          >
            <span className="font-semibold">{reading.bpm}</span> bpm · <span className="text-muted-foreground">{reading.ago.toFixed(1)}s ago</span>
          </motion.div>
        )}
      </div>
      <span className="sr-only" aria-live="polite">
        {reading ? `${reading.bpm} beats per minute, ${reading.ago.toFixed(1)} seconds ago` : ""}
      </span>
    </div>
  );
}

// Drag ball: a rubber ball in a box. Grab it, drag it around and throw it; it
// flies with your release velocity, falls under gravity, squashes against the
// walls and floor and bounces until it comes to rest, with a contact shadow
// that tightens as it nears the floor. The simulation only runs while the ball
// is moving and pauses when the box scrolls off screen. The ball is a real
// button: arrow keys push it and Space tosses it up. With reduced motion a
// thrown ball simply drops to the floor where you let go.

import { useEffect, useRef, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";

import { cn } from "@/lib/cn";

export type DragBallProps = {
  /** Downward acceleration, px/s². */
  gravity?: number;
  /** Energy kept on each bounce, 0 to 95 (%). */
  bounciness?: number;
  /** Ball diameter in px. */
  size?: number;
  /** Chart colour 1–5 for the ball. */
  tone?: 1 | 2 | 3 | 4 | 5;
  className?: string;
};

type State = { x: number; y: number; vx: number; vy: number; sx: number; sy: number; grabbed: boolean; running: boolean; visible: boolean };

export function DragBall({ gravity = 1800, bounciness = 72, size = 48, tone = 1, className }: DragBallProps) {
  const box = useRef<HTMLDivElement>(null);
  const ball = useRef<HTMLButtonElement>(null);
  const shadow = useRef<HTMLDivElement>(null);
  const s = useRef<State>({ x: 40, y: 0, vx: 220, vy: 0, sx: 1, sy: 1, grabbed: false, running: false, visible: true });
  const cfg = useRef({ gravity, bounciness, size });
  cfg.current = { gravity, bounciness, size };
  const raf = useRef(0);
  const reduce = useRef(false);
  const samples = useRef<{ x: number; y: number; t: number }[]>([]);
  const grabOffset = useRef({ x: 0, y: 0 });

  const bounds = () => {
    const el = box.current;
    return { w: el?.clientWidth ?? 300, h: el?.clientHeight ?? 180 };
  };

  const paint = () => {
    const st = s.current;
    const { h } = bounds();
    const r = cfg.current.size / 2;
    if (ball.current) {
      // Squash is applied along the axis of the last impact, anchored at the ball's centre.
      ball.current.style.transform = `translate(${st.x - r}px, ${st.y - r}px) scale(${st.sx}, ${st.sy})`;
    }
    if (shadow.current) {
      const height = Math.max(0, h - r - st.y);
      const k = Math.max(0.25, 1 - height / (h * 0.9));
      shadow.current.style.transform = `translate(${st.x - r}px, 0) scale(${k}, ${k})`;
      shadow.current.style.opacity = String(0.08 + k * 0.32);
    }
  };

  const loop = (prev: number) => (now: number) => {
    const st = s.current;
    const dt = Math.min(0.032, (now - prev) / 1000);
    const { w, h } = bounds();
    const r = cfg.current.size / 2;
    const e = cfg.current.bounciness / 100;
    if (!st.grabbed) {
      st.vy += cfg.current.gravity * dt;
      st.vx *= 1 - 0.25 * dt;
      st.vy *= 1 - 0.1 * dt;
      st.x += st.vx * dt;
      st.y += st.vy * dt;
      const impact = (speed: number, axis: "x" | "y") => {
        const amt = Math.min(0.35, Math.abs(speed) / 3000);
        if (axis === "y") [st.sx, st.sy] = [1 + amt, 1 - amt];
        else [st.sx, st.sy] = [1 - amt, 1 + amt];
      };
      if (st.y > h - r) {
        impact(st.vy, "y");
        st.y = h - r;
        st.vy = -st.vy * e;
        st.vx *= 0.9;
        if (Math.abs(st.vy) < 40) st.vy = 0;
      } else if (st.y < r) {
        impact(st.vy, "y");
        st.y = r;
        st.vy = -st.vy * e;
      }
      if (st.x > w - r) {
        impact(st.vx, "x");
        st.x = w - r;
        st.vx = -st.vx * e;
      } else if (st.x < r) {
        impact(st.vx, "x");
        st.x = r;
        st.vx = -st.vx * e;
      }
    }
    // Squash relaxes back to round.
    st.sx += (1 - st.sx) * Math.min(1, dt * 14);
    st.sy += (1 - st.sy) * Math.min(1, dt * 14);
    paint();
    const still = Math.abs(st.vx) < 4 && Math.abs(st.sx - 1) < 0.005;
    const resting = !st.grabbed && still && ((st.y >= h - r - 0.5 && st.vy === 0) || (cfg.current.gravity === 0 && Math.abs(st.vy) < 4));
    if (resting || !st.visible) {
      st.running = false;
      return;
    }
    raf.current = requestAnimationFrame(loop(now));
  };

  const wake = () => {
    const st = s.current;
    if (st.running || !st.visible) return;
    if (reduce.current) {
      // No flight: settle on the floor where it was let go.
      const { w, h } = bounds();
      const r = cfg.current.size / 2;
      if (!st.grabbed) Object.assign(st, { y: h - r, x: Math.min(w - r, Math.max(r, st.x)), vx: 0, vy: 0, sx: 1, sy: 1 });
      paint();
      return;
    }
    st.running = true;
    raf.current = requestAnimationFrame(loop(performance.now()));
  };

  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    reduce.current = mq.matches;
    const onMq = () => (reduce.current = mq.matches);
    mq.addEventListener("change", onMq);
    const io = new IntersectionObserver(([entry]) => {
      s.current.visible = entry.isIntersecting;
      if (entry.isIntersecting) wake();
    });
    if (box.current) io.observe(box.current);
    const ro = new ResizeObserver(() => {
      const st = s.current;
      const { w, h } = bounds();
      const r = cfg.current.size / 2;
      st.x = Math.min(w - r, Math.max(r, st.x));
      st.y = Math.min(h - r, st.y);
      wake();
    });
    if (box.current) ro.observe(box.current);
    paint();
    wake();
    return () => {
      cancelAnimationFrame(raf.current);
      s.current.running = false;
      mq.removeEventListener("change", onMq);
      io.disconnect();
      ro.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the loop reads live values through refs
  }, []);
  useEffect(() => {
    paint();
    wake();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-settle when the tuning changes
  }, [gravity, bounciness, size]);

  const local = (e: ReactPointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const onPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = local(e);
    const st = s.current;
    grabOffset.current = { x: st.x - p.x, y: st.y - p.y };
    st.grabbed = true;
    st.vx = st.vy = 0;
    st.sx = st.sy = 0.92;
    samples.current = [{ ...p, t: e.timeStamp }];
    wake();
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const st = s.current;
    if (!st.grabbed) return;
    const p = local(e);
    const { w, h } = bounds();
    const r = cfg.current.size / 2;
    st.x = Math.min(w - r, Math.max(r, p.x + grabOffset.current.x));
    st.y = Math.min(h - r, Math.max(r, p.y + grabOffset.current.y));
    samples.current = [...samples.current.slice(-5), { ...p, t: e.timeStamp }];
    if (reduce.current) paint();
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const st = s.current;
    if (!st.grabbed) return;
    st.grabbed = false;
    const list = samples.current.filter((q) => e.timeStamp - q.t < 100);
    if (list.length > 1) {
      const a = list[0];
      const b = list[list.length - 1];
      const dt = Math.max(0.008, (b.t - a.t) / 1000);
      st.vx = Math.max(-2400, Math.min(2400, (b.x - a.x) / dt));
      st.vy = Math.max(-2400, Math.min(2400, (b.y - a.y) / dt));
    }
    wake();
  };

  // Physics runs in physical pixels, so Left and Right push the ball left and right in either direction.
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const push: Record<string, [number, number]> = { ArrowLeft: [-420, 0], ArrowRight: [420, 0], ArrowUp: [0, -700], ArrowDown: [0, 400], " ": [0, -1100] };
    const p = push[e.key];
    if (!p) return;
    e.preventDefault();
    s.current.vx += p[0];
    s.current.vy += p[1];
    wake();
  };

  return (
    <div ref={box} className={cn("relative h-48 w-80 max-w-full touch-none select-none overflow-hidden rounded-xl border bg-card", className)}>
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-border" />
      <div ref={shadow} aria-hidden className="pointer-events-none absolute bottom-0 h-2 rounded-[50%] bg-foreground blur-[3px]" style={{ width: size, transformOrigin: "50% 100%", left: 0 }} />
      <button
        ref={ball}
        type="button"
        aria-label="Ball. Arrow keys push it, Space tosses it up."
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
        className="absolute top-0 cursor-grab rounded-full outline-none will-change-transform focus-visible:ring-[3px] focus-visible:ring-ring/50 active:cursor-grabbing"
        style={{
          width: size,
          height: size,
          left: 0,
          background: `radial-gradient(circle at 32% 28%, color-mix(in oklch, var(--chart-${tone}) 35%, oklch(1 0 0)), var(--chart-${tone}) 45%, color-mix(in oklch, var(--chart-${tone}) 70%, oklch(0 0 0)))`,
          boxShadow: "inset -4px -6px 10px oklch(0 0 0 / 0.18)",
        }}
      />
      <p className="pointer-events-none absolute start-3 top-2 text-[11px] text-muted-foreground">Grab and throw</p>
    </div>
  );
}

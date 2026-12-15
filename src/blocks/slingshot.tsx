// Slingshot: pull the stone back in the band, aim along the dotted arc and let
// go to fling it at three balloons. The bands stretch and thin as you pull, the
// stone flies under gravity, bounces once on the ground and rolls to a stop;
// any balloon it touches pops. From the keyboard, focus the stone: Left/Right
// set the pull, Up/Down the angle, and Enter or Space fires. The scene mirrors
// in RTL (the slingshot sits at the inline start). With reduced motion the
// shot is resolved at once and only the result is shown.

import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { motion } from "motion/react";
import { RotateCcw } from "lucide-react";

import { cn } from "@/lib/cn";

export type SlingshotProps = {
  /** Launch speed per px of pull. */
  power?: number;
  /** Downward acceleration, px/s². */
  gravity?: number;
  /** Show the predicted arc while aiming. */
  trajectory?: boolean;
  onHit?: (hits: number) => void;
  className?: string;
};

const W = 320;
const H = 200;
const GROUND = H - 14;
const ANCHOR = { x: 62, y: 118 };
const MAX_PULL = 62;
const R = 7;
const TARGETS = [
  { x: 214, y: 70, tone: 4 },
  { x: 258, y: 112, tone: 2 },
  { x: 290, y: 52, tone: 3 },
];

type Vec = { x: number; y: number };
type Sim = { p: Vec; v: Vec; bounced: boolean; done: boolean };

function step(s: Sim, dt: number, g: number) {
  s.v.y += g * dt;
  s.p.x += s.v.x * dt;
  s.p.y += s.v.y * dt;
  if (s.p.y > GROUND - R) {
    s.p.y = GROUND - R;
    s.v.y *= s.bounced ? -0.2 : -0.45;
    s.v.x *= 0.7;
    s.bounced = true;
  }
  if (s.bounced) s.v.x *= 0.985;
  if (s.p.x > W + 30 || s.p.x < -30 || (s.bounced && Math.abs(s.v.x) < 8 && Math.abs(s.v.y) < 30)) s.done = true;
}

export function Slingshot({ power = 9, gravity = 900, trajectory = true, onHit, className }: SlingshotProps) {
  const root = useRef<SVGSVGElement>(null);
  const [rtl, setRtl] = useState(false);
  useLayoutEffect(() => {
    if (root.current) setRtl(getComputedStyle(root.current).direction === "rtl");
  }, []);
  const vx = (x: number) => (rtl ? W - x : x);

  const [ball, setBall] = useState<Vec>(ANCHOR);
  const [aiming, setAiming] = useState(false);
  const [flying, setFlying] = useState(false);
  const [popped, setPopped] = useState<number[]>([]);
  const raf = useRef(0);
  const timer = useRef(0);
  useEffect(
    () => () => {
      cancelAnimationFrame(raf.current);
      window.clearTimeout(timer.current);
    },
    [],
  );

  const pull = (p: Vec): Vec => {
    const dx = p.x - ANCHOR.x;
    const dy = p.y - ANCHOR.y;
    const d = Math.hypot(dx, dy);
    const k = d > MAX_PULL ? MAX_PULL / d : 1;
    return { x: ANCHOR.x + dx * k, y: ANCHOR.y + dy * k };
  };
  const velocityFor = (b: Vec): Vec => ({ x: (ANCHOR.x - b.x) * power, y: (ANCHOR.y - b.y) * power });

  const hitsAt = (p: Vec, already: number[]) =>
    TARGETS.map((t, i) => (!already.includes(i) && Math.hypot(t.x - p.x, t.y - p.y + 6) < R + 14 ? i : -1)).filter((i) => i >= 0);

  const fire = (from: Vec) => {
    if (Math.hypot(from.x - ANCHOR.x, from.y - ANCHOR.y) < 8) {
      setBall(ANCHOR);
      return;
    }
    const sim: Sim = { p: { ...from }, v: velocityFor(from), bounced: false, done: false };
    let hit = [...popped];
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finish = () => {
      setFlying(false);
      setBall(ANCHOR);
      onHit?.(hit.length);
    };
    setFlying(true);
    if (reduce) {
      for (let i = 0; i < 2000 && !sim.done; i++) {
        step(sim, 1 / 120, gravity);
        hit = [...hit, ...hitsAt(sim.p, hit)];
      }
      setPopped(hit);
      finish();
      return;
    }
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      for (let i = 0; i < 4; i++) {
        step(sim, dt / 4, gravity);
        const h = hitsAt(sim.p, hit);
        if (h.length) {
          hit = [...hit, ...h];
          setPopped(hit);
        }
      }
      setBall({ ...sim.p });
      if (sim.done) {
        timer.current = window.setTimeout(finish, 250);
        return;
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  };

  // Pointer aiming, in scene coordinates (mirrored back in RTL).
  const toScene = (e: ReactPointerEvent): Vec => {
    const r = root.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    return { x: rtl ? W - x : x, y: ((e.clientY - r.top) / r.height) * H };
  };
  const onPointerDown = (e: ReactPointerEvent<SVGGElement>) => {
    if (flying || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setAiming(true);
    setBall(pull(toScene(e)));
  };
  const onPointerMove = (e: ReactPointerEvent<SVGGElement>) => {
    if (aiming) setBall(pull(toScene(e)));
  };
  const onPointerUp = () => {
    if (!aiming) return;
    setAiming(false);
    fire(ball);
  };

  const onKeyDown = (e: KeyboardEvent<SVGGElement>) => {
    if (flying) return;
    const dx = ball.x - ANCHOR.x;
    const dy = ball.y - ANCHOR.y;
    let d = Math.hypot(dx, dy);
    let a = d > 0.5 ? Math.atan2(dy, dx) : Math.PI * 0.82; // default aim: back and a little down
    const back = rtl ? 1 : -1;
    if (e.key === "ArrowLeft") d += 6 * -back;
    else if (e.key === "ArrowRight") d += 6 * back;
    else if (e.key === "ArrowUp") a -= 0.06;
    else if (e.key === "ArrowDown") a += 0.06;
    else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      fire(ball);
      return;
    } else return;
    e.preventDefault();
    d = Math.max(0, Math.min(MAX_PULL, d));
    setBall({ x: ANCHOR.x + Math.cos(a) * d, y: ANCHOR.y + Math.sin(a) * d });
  };

  // Predicted arc while aiming.
  const dots: Vec[] = [];
  if (trajectory && !flying && Math.hypot(ball.x - ANCHOR.x, ball.y - ANCHOR.y) > 8) {
    const s: Sim = { p: { ...ball }, v: velocityFor(ball), bounced: false, done: false };
    for (let i = 0; i < 90 && !s.bounced && !s.done; i++) {
      step(s, 1 / 60, gravity);
      if (i % 4 === 3) dots.push({ ...s.p });
    }
  }

  const stretch = Math.hypot(ball.x - ANCHOR.x, ball.y - ANCHOR.y) / MAX_PULL;
  const band = Math.max(1.5, 4 - stretch * 2.2);
  const tipBack = { x: ANCHOR.x - 11, y: ANCHOR.y - 4 };
  const tipFront = { x: ANCHOR.x + 11, y: ANCHOR.y - 4 };
  const banded = !flying;
  const left = TARGETS.length - popped.length;

  return (
    <div className={cn("flex flex-col items-center gap-2", className)}>
      <svg ref={root} viewBox={`0 0 ${W} ${H}`} className="w-80 max-w-full touch-none select-none rounded-xl border bg-card" role="group" aria-label="Slingshot game">
        <rect x={0} y={GROUND} width={W} height={H - GROUND} fill="var(--muted)" />
        <line x1={0} x2={W} y1={GROUND} y2={GROUND} stroke="var(--border)" />

        {TARGETS.map((t, i) => {
          const gone = popped.includes(i);
          return (
            <motion.g key={i} initial={false} animate={gone ? { scale: 1.7, opacity: 0 } : { scale: 1, opacity: 1 }} transition={gone ? { duration: 0.22 } : { type: "spring", stiffness: 400, damping: 14 }}>
              <line x1={vx(t.x)} y1={t.y + 13} x2={vx(t.x) + 2} y2={t.y + 34} stroke="var(--muted-foreground)" strokeWidth={0.8} />
              <ellipse cx={vx(t.x)} cy={t.y} rx={11} ry={13} fill={`var(--chart-${t.tone})`} />
              <ellipse cx={vx(t.x) - 3.5} cy={t.y - 5} rx={3} ry={4} fill="oklch(1 0 0 / 0.45)" />
            </motion.g>
          );
        })}

        {dots.map((d, i) => (
          <circle key={i} cx={vx(d.x)} cy={d.y} r={Math.max(1, 2.4 - i * 0.12)} fill="var(--muted-foreground)" opacity={0.7 - i * 0.03} />
        ))}

        {/* Fork and bands: back band under the stone, front band over it. */}
        <path d={`M${vx(ANCHOR.x)} ${GROUND} L${vx(ANCHOR.x)} ${ANCHOR.y + 22} L${vx(tipBack.x)} ${tipBack.y} M${vx(ANCHOR.x)} ${ANCHOR.y + 22} L${vx(tipFront.x)} ${tipFront.y}`} fill="none" stroke="var(--foreground)" strokeOpacity={0.7} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
        {banded && <line x1={vx(tipBack.x)} y1={tipBack.y} x2={vx(ball.x)} y2={ball.y} stroke="var(--destructive)" strokeWidth={band} strokeLinecap="round" />}
        <g
          tabIndex={0}
          role="button"
          aria-label={`Stone. Arrow keys aim, Enter fires. ${left} of ${TARGETS.length} balloons left.`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onKeyDown={onKeyDown}
          className={cn("outline-none [&:focus-visible>circle:last-child]:stroke-ring [&:focus-visible>circle:last-child]:stroke-[3]", !flying && "cursor-grab active:cursor-grabbing")}
        >
          <circle cx={vx(ball.x)} cy={ball.y} r={22} fill="transparent" />
          <circle cx={vx(ball.x)} cy={ball.y} r={R} fill="var(--foreground)" stroke="transparent" strokeOpacity={0.5} />
        </g>
        {banded && <line x1={vx(tipFront.x)} y1={tipFront.y} x2={vx(ball.x)} y2={ball.y} stroke="var(--destructive)" strokeWidth={band} strokeLinecap="round" />}
      </svg>
      <div className="flex h-10 items-center gap-3 text-xs text-muted-foreground">
        <span aria-live="polite" className="tabular-nums">{left === 0 ? "All balloons popped!" : `${popped.length} / ${TARGETS.length} popped`}</span>
        <button type="button" onClick={() => setPopped([])} disabled={popped.length === 0 || flying} className="inline-flex h-10 items-center gap-1.5 rounded-full px-3 font-medium hover:bg-muted hover:text-foreground disabled:opacity-40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <RotateCcw className="size-3.5" aria-hidden /> Reset
        </button>
      </div>
    </div>
  );
}

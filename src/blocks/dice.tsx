// Dice: a tray of 3D dice. Grab the tray and the dice turn under your finger;
// fling and release and they tumble, hop and settle on random faces, each with
// its own spin and a slight delay so they never land in lockstep. A tap or the
// Roll button throws them with a normal flick. The Roll button and the tray
// are real controls (Enter or Space rolls), and the total is announced. With
// reduced motion the dice show their new faces at once.

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { animate, motion, useMotionValue, useReducedMotion, type MotionValue } from "motion/react";
import { Dices } from "lucide-react";

import { cn } from "@/lib/cn";

export type DiceProps = {
  /** Number of dice, 1 to 3. */
  count?: number;
  /** Edge length of a die, in px. */
  size?: number;
  /** Extra full turns in a normal roll. */
  spin?: number;
  onRoll?: (values: number[]) => void;
  className?: string;
};

// Pip positions on a 3×3 grid (0..8, row-major) for each value.
const PIPS: Record<number, number[]> = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
// Where each face sits on the cube, and the cube rotation that brings it to the front.
const FACES: { value: number; place: string; show: [number, number] }[] = [
  { value: 1, place: "", show: [0, 0] },
  { value: 6, place: "rotateY(180deg)", show: [0, 180] },
  { value: 3, place: "rotateY(90deg)", show: [0, -90] },
  { value: 4, place: "rotateY(-90deg)", show: [0, 90] },
  { value: 2, place: "rotateX(90deg)", show: [-90, 0] },
  { value: 5, place: "rotateX(-90deg)", show: [90, 0] },
];

function Die({ rx, ry, y, size }: { rx: MotionValue<number>; ry: MotionValue<number>; y: MotionValue<number>; size: number }) {
  return (
    <motion.div style={{ y, width: size, height: size }} className="relative">
      <motion.div className="absolute inset-0" style={{ rotateX: rx, rotateY: ry, transformPerspective: 600, transformStyle: "preserve-3d" }}>
        {FACES.map((f) => (
          <div
            key={f.value}
            className="absolute inset-0 grid grid-cols-3 grid-rows-3 rounded-[22%] border bg-card p-[16%]"
            style={{ transform: `${f.place} translateZ(${size / 2}px)`, boxShadow: "inset 0 0 0 1px var(--border), inset -3px -4px 8px oklch(0 0 0 / 0.08)" }}
          >
            {Array.from({ length: 9 }, (_, i) => (
              <span key={i} className="flex items-center justify-center">
                {PIPS[f.value].includes(i) && <span className={cn("size-[70%] rounded-full", f.value === 1 ? "bg-destructive" : "bg-foreground")} style={{ boxShadow: "inset 0 1px 2px oklch(0 0 0 / 0.4)" }} />}
              </span>
            ))}
          </div>
        ))}
      </motion.div>
    </motion.div>
  );
}

function useDie() {
  return { rx: useMotionValue(-18), ry: useMotionValue(24), y: useMotionValue(0) };
}

export function Dice({ count = 2, size = 56, spin = 2, onRoll, className }: DiceProps) {
  const reduce = useReducedMotion();
  const all = [useDie(), useDie(), useDie()];
  const n = Math.max(1, Math.min(3, Math.round(count)));
  const dice = all.slice(0, n);
  const [values, setValues] = useState<number[]>([1, 1, 1]);
  const [rolling, setRolling] = useState(false);
  const rollingRef = useRef(false);

  // Start every die showing 1, tilted a little so it reads as a cube.
  const tiltOf = (i: number): [number, number] => [-16 + i * 4, 20 - i * 14];
  useEffect(() => {
    all.forEach((d, i) => {
      const [tx, ty] = tiltOf(i);
      d.rx.set(tx);
      d.ry.set(ty);
    });
    return () => all.forEach((d) => [d.rx, d.ry, d.y].forEach((m) => m.stop()));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- motion values are stable
  }, []);

  const roll = (power = 1, dir: [number, number] = [1, 1]) => {
    if (rollingRef.current) return;
    rollingRef.current = true;
    setRolling(true);
    const next = dice.map(() => 1 + Math.floor(Math.random() * 6));
    const turns = Math.max(1, Math.round(spin * power));
    const jobs = dice.map((d, i) => {
      const face = FACES.find((f) => f.value === next[i])!;
      const [tx, ty] = tiltOf(i);
      // Land on the face, plus whole turns in the direction of the throw, plus the resting tilt.
      const towards = (cur: number, base: number, sign: number, extra: number) => {
        const k = Math.round((cur - base) / 360) + sign * (extra + i % 2);
        return base + k * 360;
      };
      const targetX = towards(d.rx.get(), face.show[0] + tx, dir[1] >= 0 ? -1 : 1, turns);
      const targetY = towards(d.ry.get(), face.show[1] + ty, dir[0] >= 0 ? 1 : -1, turns);
      if (reduce) {
        d.rx.set(targetX);
        d.ry.set(targetY);
        return Promise.resolve();
      }
      const t = 0.9 + power * 0.25 + i * 0.12;
      const hop = 26 * power + i * 6;
      animate(d.y, [d.y.get(), -hop, 0, -hop * 0.18, 0], { duration: t, times: [0, 0.35, 0.7, 0.84, 1], ease: ["easeOut", "easeIn", "easeOut", "easeIn"], delay: i * 0.05 });
      animate(d.rx, targetX, { duration: t, ease: [0.2, 0.6, 0.3, 1], delay: i * 0.05 });
      return animate(d.ry, targetY, { duration: t, ease: [0.2, 0.6, 0.3, 1], delay: i * 0.05 }).then(() => undefined);
    });
    Promise.all(jobs).then(() => {
      rollingRef.current = false;
      setRolling(false);
      setValues((v) => next.concat(v.slice(next.length)));
      onRoll?.(next);
    });
  };

  // Drag the tray: dice turn with the finger, then a fling rolls them.
  const drag = useRef<{ id: number; x: number; y: number; start: [number, number][]; moved: boolean; last: { x: number; y: number; t: number }[] } | null>(null);
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (rollingRef.current || (e.pointerType === "mouse" && e.button !== 0)) return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, start: dice.map((d) => [d.rx.get(), d.ry.get()]), moved: false, last: [{ x: e.clientX, y: e.clientY, t: e.timeStamp }] };
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) > 6) {
      d.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (!d.moved) return;
    dice.forEach((die, i) => {
      die.ry.set(d.start[i][1] + dx * 0.9);
      die.rx.set(d.start[i][0] - dy * 0.9);
    });
    d.last = [...d.last.slice(-5), { x: e.clientX, y: e.clientY, t: e.timeStamp }];
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (!d.moved) return roll();
    const a = d.last.find((q) => e.timeStamp - q.t < 120) ?? d.last[0];
    const dt = Math.max(8, e.timeStamp - a.t);
    const vx = (e.clientX - a.x) / dt;
    const vy = (e.clientY - a.y) / dt;
    const speed = Math.hypot(vx, vy);
    roll(Math.min(2.2, Math.max(0.5, speed * 0.9)), [vx || 1, -(vy || -1)]);
  };

  const shown = values.slice(0, n);
  const total = shown.reduce((s, v) => s + v, 0);
  return (
    <div className={cn("flex flex-col items-center gap-3", className)}>
      <div
        role="button"
        tabIndex={0}
        aria-label={`Dice tray. Drag and fling, or press Enter to roll ${n} ${n === 1 ? "die" : "dice"}.`}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            roll();
          }
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (drag.current = null)}
        className="flex h-36 w-72 max-w-full cursor-grab touch-none select-none items-end justify-center gap-6 rounded-2xl border bg-muted/50 pb-8 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:cursor-grabbing"
        style={{ perspective: 600 }}
      >
        {dice.map((d, i) => (
          <Die key={i} {...d} size={size} />
        ))}
      </div>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => roll()}
          className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground shadow-card transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <Dices className="size-4" aria-hidden /> Roll
        </button>
        <p className="min-w-24 text-sm text-muted-foreground" aria-live="polite">
          {rolling ? "Rolling…" : n > 1 ? <>Total <span className="font-semibold tabular-nums text-foreground">{total}</span></> : <>Rolled <span className="font-semibold tabular-nums text-foreground">{total}</span></>}
        </p>
      </div>
    </div>
  );
}

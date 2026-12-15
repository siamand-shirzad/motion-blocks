// Confetti button: press it and a burst of paper confetti fires up out of the
// button, fans out, tumbles and flutters down under gravity, then clears.
// Each piece is a ribbon or a dot in the theme's chart colours, drawn on a
// canvas that floats over the button without blocking clicks. Pressing
// again mid-burst adds another burst. With reduced motion there is no
// confetti: the button just gives a calm "done" state.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Check, PartyPopper } from "lucide-react";

import { cn } from "@/lib/cn";

export type ConfettiButtonProps = {
  children?: ReactNode;
  /** Label shown briefly after the press. */
  doneLabel?: ReactNode;
  onClick?: () => void;
  /** Pieces per burst. */
  count?: number;
  /** Width of the fan, in degrees. */
  spread?: number;
  /** Launch speed, 1 to 10. */
  power?: number;
  /** Pull downward, 1 to 10. */
  gravity?: number;
  className?: string;
};

type Piece = { x: number; y: number; vx: number; vy: number; rot: number; vr: number; tilt: number; vt: number; w: number; h: number; round: boolean; color: string; life: number };

// The canvas is larger than the button; the button sits low in it so the burst has room to rise.
const CANVAS_W = 520;
const CANVAS_H = 440;
const ORIGIN_Y = 0.72;

export function ConfettiButton({ children = "Celebrate", doneLabel = "Woohoo!", onClick, count = 90, spread = 70, power = 6, gravity = 5, className }: ConfettiButtonProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pieces = useRef<Piece[]>([]);
  const frame = useRef(0);
  const reduce = useReducedMotion();
  const [done, setDone] = useState(false);
  const doneTimer = useRef(0);

  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      window.clearTimeout(doneTimer.current);
    },
    [],
  );

  const loop = () => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    const g = 0.06 + gravity * 0.035;
    pieces.current = pieces.current.filter((p) => p.y < CANVAS_H + 20 && p.life > 0);
    for (const p of pieces.current) {
      p.vx *= 0.975;
      p.vy = p.vy * 0.975 + g;
      // A little sideways wobble makes the paper look like it is catching air.
      p.x += p.vx + Math.sin(p.tilt) * 0.6;
      p.y += p.vy;
      p.rot += p.vr;
      p.tilt += p.vt;
      p.life -= 1;
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.life / 40);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.round) {
        ctx.beginPath();
        ctx.arc(0, 0, p.w / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Scaling by cos(tilt) flips the ribbon over and over as it falls.
        ctx.scale(1, Math.cos(p.tilt));
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      }
      ctx.restore();
    }
    frame.current = pieces.current.length ? requestAnimationFrame(loop) : 0;
  };

  const burst = () => {
    const el = canvas.current;
    if (!el) return;
    const dpr = window.devicePixelRatio || 1;
    if (el.width !== CANVAS_W * dpr) {
      el.width = CANVAS_W * dpr;
      el.height = CANVAS_H * dpr;
    }
    const css = getComputedStyle(el);
    const colors = [1, 2, 3, 4, 5].map((i) => css.getPropertyValue(`--chart-${i}`).trim() || "gray");
    const ox = CANVAS_W / 2;
    const oy = CANVAS_H * ORIGIN_Y;
    for (let i = 0; i < count; i++) {
      const angle = ((-90 + (Math.random() - 0.5) * spread) * Math.PI) / 180;
      const speed = (3 + power * 1.1) * (0.55 + Math.random() * 0.6);
      const round = Math.random() < 0.25;
      pieces.current.push({
        x: ox + (Math.random() - 0.5) * 40,
        y: oy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.3,
        tilt: Math.random() * Math.PI * 2,
        vt: 0.08 + Math.random() * 0.12,
        w: round ? 5 + Math.random() * 3 : 6 + Math.random() * 5,
        h: round ? 0 : 3 + Math.random() * 3,
        round,
        color: colors[i % colors.length],
        life: 150 + Math.random() * 70,
      });
    }
    if (!frame.current) frame.current = requestAnimationFrame(loop);
  };

  const press = () => {
    if (!reduce) burst();
    setDone(true);
    window.clearTimeout(doneTimer.current);
    doneTimer.current = window.setTimeout(() => setDone(false), 1600);
    onClick?.();
  };

  return (
    <span className="relative inline-flex">
      <canvas
        ref={canvas}
        aria-hidden
        className="pointer-events-none absolute start-1/2 z-10 -translate-x-1/2 rtl:translate-x-1/2"
        style={{ width: CANVAS_W, height: CANVAS_H, top: `calc(50% - ${CANVAS_H * ORIGIN_Y}px)` }}
      />
      <motion.button
        type="button"
        onClick={press}
        whileTap={{ scale: 0.94 }}
        transition={{ type: "spring", stiffness: 600, damping: 20 }}
        className={cn(
          "relative inline-flex h-11 min-w-36 items-center justify-center gap-2 overflow-hidden rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground shadow-raised focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
          className,
        )}
      >
        <motion.span
          key={done ? "done" : "idle"}
          initial={{ y: 14, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ type: "spring", stiffness: 500, damping: 26 }}
          className="inline-flex items-center gap-2"
        >
          {done ? <Check className="size-4" aria-hidden /> : <PartyPopper className="size-4" aria-hidden />}
          {done ? doneLabel : children}
        </motion.span>
      </motion.button>
      <span className="sr-only" aria-live="polite">{done ? "Celebrated" : ""}</span>
    </span>
  );
}

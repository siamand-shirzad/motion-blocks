// Foggy word: a word hidden in drifting fog that clears wherever the pointer
// wipes it, like a hand across a misted window. A soft hole follows the
// pointer on a spring, the sharp word shows through it, and the fog rolls
// back in when the pointer leaves. Focusing the card (it is a focusable
// region labelled with the word) clears the whole word for keyboard users.
// The fog drifts slowly; with reduced motion it holds still.

import { useEffect, useRef, useState } from "react";
import { animate, motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring } from "motion/react";

import { cn } from "@/lib/cn";

export type FoggyWordProps = {
  word?: string;
  caption?: string;
  /** Radius of the clear patch, in px. */
  radius?: number;
  /** Blur of the fogged word, in px. */
  blur?: number;
  /** Fog density, 0–100. */
  fog?: number;
  className?: string;
};

const CLOUDS = [
  { x: "8%", y: "20%", w: "60%", dx: 26, d: 9 },
  { x: "45%", y: "45%", w: "55%", dx: -30, d: 11 },
  { x: "20%", y: "60%", w: "50%", dx: 22, d: 13 },
  { x: "60%", y: "5%", w: "45%", dx: -18, d: 10 },
];

export function FoggyWord({ word = "Clarity", caption = "Wipe the glass", radius = 90, blur = 9, fog = 65, className }: FoggyWordProps) {
  const box = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const x = useSpring(0, { stiffness: 260, damping: 28 });
  const y = useSpring(0, { stiffness: 260, damping: 28 });
  const r = useMotionValue(0);
  const [focused, setFocused] = useState(false);

  const mask = useMotionTemplate`radial-gradient(circle ${r}px at ${x}px ${y}px, black 0%, black 35%, transparent 100%)`;

  const open = (to: number) => animate(r, to, reduce ? { duration: 0 } : { type: "spring", stiffness: 140, damping: 22 });
  useEffect(() => {
    if (!focused || !box.current) return;
    const b = box.current.getBoundingClientRect();
    x.jump(b.width / 2);
    y.jump(b.height / 2);
    const c = open(Math.hypot(b.width, b.height));
    return () => c.stop();
    // `open` is recreated every render; the effect only follows focus.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focused]);

  const fogAlpha = fog / 100;
  return (
    <div
      ref={box}
      tabIndex={0}
      role="group"
      aria-label={word}
      onFocus={() => setFocused(true)}
      onBlur={() => {
        setFocused(false);
        open(0);
      }}
      onPointerEnter={(e) => {
        const b = e.currentTarget.getBoundingClientRect();
        x.jump(e.clientX - b.left);
        y.jump(e.clientY - b.top);
        open(radius);
      }}
      onPointerMove={(e) => {
        const b = e.currentTarget.getBoundingClientRect();
        x.set(e.clientX - b.left);
        y.set(e.clientY - b.top);
        if (!focused && r.get() < radius * 0.9) open(radius);
      }}
      onPointerLeave={() => !focused && open(0)}
      className={cn(
        "relative flex h-48 w-full cursor-crosshair touch-none flex-col items-center justify-center overflow-hidden rounded-2xl border bg-card shadow-card outline-none select-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
        className,
      )}
    >
      {/* Fogged layer: the word blurred behind drifting cloud. */}
      <div aria-hidden className="absolute inset-0 flex items-center justify-center">
        <span className="text-5xl font-bold tracking-tight text-muted-foreground" style={{ filter: `blur(${blur}px)`, opacity: 0.85 - fogAlpha * 0.35 }}>
          {word}
        </span>
      </div>
      <div aria-hidden className="absolute inset-0">
        {CLOUDS.map((c, i) => (
          <motion.span
            key={i}
            className="absolute aspect-[2/1] rounded-full"
            style={{
              left: c.x,
              top: c.y,
              width: c.w,
              background: `radial-gradient(closest-side, color-mix(in oklch, var(--muted) ${Math.round(fogAlpha * 100)}%, transparent), transparent)`,
              filter: "blur(10px)",
            }}
            animate={reduce ? undefined : { x: [0, c.dx, 0], y: [0, c.dx * 0.25, 0] }}
            transition={{ duration: c.d, repeat: Infinity, ease: "easeInOut" }}
          />
        ))}
        <div className="absolute inset-0" style={{ background: `color-mix(in oklch, var(--card) ${Math.round(fogAlpha * 45)}%, transparent)` }} />
      </div>
      {/* Clear layer: the sharp word, shown only through the wiped patch. */}
      <motion.div
        aria-hidden
        className="absolute inset-0 flex items-center justify-center bg-card"
        style={{ maskImage: mask, WebkitMaskImage: mask }}
      >
        <span className="bg-linear-to-br from-foreground to-primary bg-clip-text text-5xl font-bold tracking-tight text-transparent">{word}</span>
      </motion.div>
      <p aria-hidden className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-xs text-muted-foreground">
        {caption}
      </p>
    </div>
  );
}

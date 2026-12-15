// Magnetic letters: a headline whose letters lean toward the pointer like
// iron filings near a magnet. Letters inside the radius are pulled toward it,
// the nearest ones hardest, and spring back when it moves away or leaves.
// Each letter runs its own spring, so the word ripples rather than moving as
// a block. The pointer is tracked on the window, so the magnet reaches
// beyond the heading's own box. The heading keeps its plain text for screen readers (the letter
// spans are aria-hidden); the pull is decoration. With reduced motion the
// letters stay put.

import { useEffect, useRef, type ElementType } from "react";
import { motion, useReducedMotion, useSpring, type MotionValue } from "motion/react";

import { cn } from "@/lib/cn";

export type MagneticLettersProps = {
  text?: string;
  /** How far letters travel toward the pointer, 0–100. */
  strength?: number;
  /** Reach of the magnet, in px. */
  radius?: number;
  /** How springy the letters are, 0–100. */
  bounce?: number;
  as?: ElementType;
  className?: string;
};

type LetterHandle = { el: HTMLSpanElement; x: MotionValue<number>; y: MotionValue<number>; s: MotionValue<number> };

function Letter({ char, bounce, register }: { char: string; bounce: number; register: (h: LetterHandle | null) => void }) {
  const spring = { stiffness: 260, damping: 26 - bounce * 0.18, mass: 0.6 };
  const x = useSpring(0, spring);
  const y = useSpring(0, spring);
  const s = useSpring(1, spring);
  const el = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (el.current) register({ el: el.current, x, y, s });
    return () => register(null);
  }, [register, x, y, s]);
  return (
    <motion.span ref={el} className="inline-block will-change-transform" style={{ x, y, scale: s }}>
      {char}
    </motion.span>
  );
}

export function MagneticLetters({ text = "Pull me closer", strength = 55, radius = 140, bounce = 45, as: Tag = "p", className }: MagneticLettersProps) {
  const handles = useRef(new Map<number, LetterHandle>());
  const reduce = useReducedMotion();
  const registers = useRef(new Map<number, (h: LetterHandle | null) => void>());
  const registerFor = (i: number) => {
    let fn = registers.current.get(i);
    if (!fn) {
      fn = (h) => (h ? handles.current.set(i, h) : handles.current.delete(i));
      registers.current.set(i, fn);
    }
    return fn;
  };

  const pull = (px: number, py: number) => {
    if (reduce) return;
    const k = (strength / 100) * 0.55;
    handles.current.forEach(({ el, x, y, s }) => {
      // Measure without the current offset so the field does not chase itself.
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2 - x.get();
      const cy = r.top + r.height / 2 - y.get();
      const dx = px - cx;
      const dy = py - cy;
      const d = Math.hypot(dx, dy);
      const f = d < radius ? (1 - d / radius) ** 2 : 0;
      x.set(dx * k * f);
      y.set(dy * k * f);
      s.set(1 + f * (strength / 100) * 0.35);
    });
  };
  const release = () => handles.current.forEach(({ x, y, s }) => (x.set(0), y.set(0), s.set(1)));

  // Listen on the window so the magnet reaches past the heading's own box.
  const live = useRef({ pull, release });
  live.current = { pull, release };
  useEffect(() => {
    const move = (e: PointerEvent) => live.current.pull(e.clientX, e.clientY);
    const out = () => live.current.release();
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", out);
    return () => {
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", out);
    };
  }, []);

  const words = text.split(" ");
  let index = 0;
  return (
    <Tag className={cn("cursor-default text-4xl font-bold tracking-tight select-none", className)}>
      <span className="sr-only">{text}</span>
      {words.map((word, w) => (
        <span key={w} aria-hidden className="inline-block whitespace-nowrap">
          {word.split("").map((c) => {
            const i = index++;
            return <Letter key={i} char={c} bounce={bounce} register={registerFor(i)} />;
          })}
          {w < words.length - 1 && <span className="inline-block w-[0.28em]" />}
        </span>
      ))}
    </Tag>
  );
}

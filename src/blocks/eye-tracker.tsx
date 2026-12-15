// Eye tracker: a little mascot whose eyes follow the pointer anywhere on the
// page. Each eye aims on its own, so they cross when the pointer comes
// between them; pupils widen when the pointer is over the face, and the
// mascot blinks every few seconds. When the pointer leaves the window the
// eyes drift back to centre. It is decorative (role="img" with a label);
// with reduced motion the eyes still look but blinking is turned off.

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion, useSpring } from "motion/react";

import { cn } from "@/lib/cn";

export type EyeTrackerProps = {
  /** Diameter of one eye, in px. */
  size?: number;
  /** Seconds between blinks (on average). */
  blinkEvery?: number;
  /** How quickly the eyes follow, 0 (lazy) to 100 (snappy). */
  follow?: number;
  label?: string;
  className?: string;
};

function Eye({ size, follow, blink, wide, aim }: { size: number; follow: number; blink: boolean; wide: boolean; aim: { x: number; y: number } | null }) {
  const ref = useRef<HTMLDivElement>(null);
  const spring = { stiffness: 80 + follow * 4, damping: 14 + follow * 0.12, mass: 0.6 };
  const x = useSpring(0, spring);
  const y = useSpring(0, spring);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!aim) {
      x.set(0);
      y.set(0);
      return;
    }
    const r = el.getBoundingClientRect();
    const dx = aim.x - (r.left + r.width / 2);
    const dy = aim.y - (r.top + r.height / 2);
    const d = Math.hypot(dx, dy) || 1;
    // Pupils travel further the further away the target is, up to the rim.
    const reach = size * 0.26 * Math.min(1, d / (size * 2.2));
    x.set((dx / d) * reach);
    y.set((dy / d) * reach);
  }, [aim, size, x, y]);

  const pupil = size * (wide ? 0.44 : 0.36);
  return (
    <div ref={ref} className="relative overflow-hidden rounded-full border-2 border-foreground/80 bg-card shadow-card" style={{ width: size, height: size }}>
      <motion.div className="absolute top-1/2 left-1/2" style={{ x, y }}>
        <motion.div
          className="relative rounded-full bg-foreground"
          initial={false}
          animate={{ width: pupil, height: pupil, marginLeft: -pupil / 2, marginTop: -pupil / 2 }}
          transition={{ type: "spring", stiffness: 300, damping: 20 }}
        >
          <span className="absolute rounded-full bg-card" style={{ width: pupil * 0.28, height: pupil * 0.28, top: pupil * 0.18, left: pupil * 0.55 }} />
        </motion.div>
      </motion.div>
      {/* Eyelids: top and bottom close together for a blink. */}
      <motion.div
        className="absolute inset-x-0 top-0 origin-top bg-muted"
        style={{ height: "52%", borderBottom: "2px solid color-mix(in oklch, var(--foreground) 80%, transparent)" }}
        initial={false}
        animate={{ scaleY: blink ? 1 : 0 }}
        transition={{ duration: blink ? 0.07 : 0.12, ease: "easeInOut" }}
      />
      <motion.div
        className="absolute inset-x-0 bottom-0 origin-bottom bg-muted"
        style={{ height: "50%" }}
        initial={false}
        animate={{ scaleY: blink ? 1 : 0 }}
        transition={{ duration: blink ? 0.07 : 0.12, ease: "easeInOut" }}
      />
    </div>
  );
}

export function EyeTracker({ size = 64, blinkEvery = 4, follow = 55, label = "A mascot whose eyes follow your pointer", className }: EyeTrackerProps) {
  const [aim, setAim] = useState<{ x: number; y: number } | null>(null);
  const [blink, setBlink] = useState(false);
  const [wide, setWide] = useState(false);
  const reduce = useReducedMotion();

  useEffect(() => {
    let raf = 0;
    let pending: { x: number; y: number } | null = null;
    const move = (e: PointerEvent) => {
      pending = { x: e.clientX, y: e.clientY };
      if (!raf)
        raf = requestAnimationFrame(() => {
          raf = 0;
          setAim(pending);
        });
    };
    const out = () => setAim(null);
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", out);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", out);
    };
  }, []);

  useEffect(() => {
    if (reduce) return;
    let t = 0;
    const schedule = () => {
      t = window.setTimeout(() => {
        setBlink(true);
        t = window.setTimeout(() => {
          setBlink(false);
          // Now and then a double blink.
          if (Math.random() < 0.2)
            t = window.setTimeout(() => {
              setBlink(true);
              t = window.setTimeout(() => {
                setBlink(false);
                schedule();
              }, 110);
            }, 140);
          else schedule();
        }, 120);
      }, blinkEvery * 1000 * (0.6 + Math.random() * 0.8));
    };
    schedule();
    return () => window.clearTimeout(t);
  }, [blinkEvery, reduce]);

  return (
    <div
      role="img"
      aria-label={label}
      onPointerEnter={() => setWide(true)}
      onPointerLeave={() => setWide(false)}
      className={cn("relative flex flex-col items-center rounded-[2rem] border bg-accent px-6 pt-6 pb-4 shadow-card", className)}
      style={{ gap: size * 0.18 }}
    >
      <div dir="ltr" className="flex" style={{ gap: size * 0.22 }}>
        <Eye size={size} follow={follow} blink={blink} wide={wide} aim={aim} />
        <Eye size={size} follow={follow} blink={blink} wide={wide} aim={aim} />
      </div>
      {/* A small mouth that opens a touch when the pointer is close. */}
      <motion.span
        className="block rounded-full bg-foreground/80"
        initial={false}
        animate={{ width: wide ? size * 0.32 : size * 0.45, height: wide ? size * 0.22 : 4 }}
        transition={{ type: "spring", stiffness: 300, damping: 22 }}
      />
    </div>
  );
}

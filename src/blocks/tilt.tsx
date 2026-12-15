// Tilt: a card that leans toward the pointer in 3D. A soft glare follows the
// cursor across the surface and the inner layers sit at different depths, so
// the logo, chip and name drift apart like a holographic badge. Leaving the
// card lets it settle back flat on a spring. On touch it tilts while you press
// and drag across it. Keyboard focus gives it a gentle lift instead, and with
// reduced motion it stays flat. The tilt follows the pointer physically, so it
// needs no RTL mirroring; text inside follows the page direction.

import { type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import { Sparkles } from "lucide-react";

import { cn } from "@/lib/cn";

export type TiltProps = {
  children?: ReactNode;
  /** Maximum lean in degrees. */
  maxTilt?: number;
  /** Strength of the moving glare, 0 to 100. */
  glare?: number;
  /** Depth between layers, in px. */
  depth?: number;
  /** Scale while hovered. */
  lift?: number;
  className?: string;
};

function DefaultFace({ depth }: { depth: number }) {
  return (
    <>
      <div className="absolute inset-0 rounded-[inherit] bg-primary" />
      <div
        className="absolute inset-0 rounded-[inherit] opacity-60"
        style={{ background: "radial-gradient(120% 80% at 100% 0%, var(--chart-4), transparent 55%), radial-gradient(90% 70% at 0% 100%, var(--chart-2), transparent 60%)" }}
      />
      <div className="absolute inset-0 flex flex-col justify-between p-5 text-primary-foreground" style={{ transformStyle: "preserve-3d" }}>
        <div className="flex items-center justify-between" style={{ transform: `translateZ(${depth}px)` }}>
          <span className="flex items-center gap-1.5 text-sm font-semibold"><Sparkles className="size-4" aria-hidden /> Lumen Pro</span>
          <span className="rounded-full bg-primary-foreground/20 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider">Member</span>
        </div>
        <div className="h-7 w-10 rounded-md bg-primary-foreground/30 ring-1 ring-primary-foreground/40" style={{ transform: `translateZ(${depth * 1.6}px)` }} />
        <div className="flex items-end justify-between" style={{ transform: `translateZ(${depth * 2}px)` }}>
          <div>
            <p className="text-[10px] uppercase tracking-[0.16em] text-primary-foreground/70">Card holder</p>
            <p className="text-sm font-medium">Jordan Ellis</p>
          </div>
          <p dir="ltr" className="font-mono text-xs tracking-widest text-primary-foreground/85">•••• 2048</p>
        </div>
      </div>
    </>
  );
}

export function Tilt({ children, maxTilt = 14, glare = 55, depth = 24, lift = 1.04, className }: TiltProps) {
  const reduce = useReducedMotion();
  // Pointer position over the card, -0.5..0.5 on each axis.
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const hover = useMotionValue(0);
  const spring = { stiffness: 220, damping: 20, mass: 0.6 };
  const rotateX = useSpring(useTransform(py, (v) => (reduce ? 0 : -v * maxTilt * 2)), spring);
  const rotateY = useSpring(useTransform(px, (v) => (reduce ? 0 : v * maxTilt * 2)), spring);
  const scale = useSpring(useTransform(hover, (h) => 1 + (lift - 1) * h), spring);
  const gx = useTransform(px, (v) => `${(v + 0.5) * 100}%`);
  const gy = useTransform(py, (v) => `${(v + 0.5) * 100}%`);
  const glareOpacity = useSpring(useTransform(hover, (h) => (h * glare) / 100), spring);
  const glareBg = useMotionTemplate`radial-gradient(circle at ${gx} ${gy}, oklch(1 0 0 / 0.55), oklch(1 0 0 / 0.12) 30%, transparent 60%)`;
  const shadowY = useTransform(rotateX, (r) => 18 - r * 0.6);
  const shadowX = useTransform(rotateY, (r) => r * 0.6);
  const boxShadow = useMotionTemplate`${shadowX}px ${shadowY}px 40px -14px oklch(0 0 0 / 0.35)`;

  const track = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    px.set((e.clientX - r.left) / r.width - 0.5);
    py.set((e.clientY - r.top) / r.height - 0.5);
    hover.set(1);
  };
  const leave = () => {
    px.set(0);
    py.set(0);
    hover.set(0);
  };

  return (
    <div className={cn("flex items-center justify-center p-4", className)} style={{ perspective: 800 }}>
      <motion.div
        tabIndex={0}
        role="img"
        aria-label="Lumen Pro membership card for Jordan Ellis"
        onPointerMove={track}
        onPointerEnter={track}
        onPointerLeave={leave}
        onPointerCancel={leave}
        onFocus={() => hover.set(0.6)}
        onBlur={leave}
        style={{ rotateX, rotateY, scale, boxShadow, transformStyle: "preserve-3d" }}
        className="relative aspect-[1.586] w-72 touch-none rounded-2xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        {children ?? <DefaultFace depth={depth} />}
        <motion.div aria-hidden className="pointer-events-none absolute inset-0 rounded-[inherit] mix-blend-overlay" style={{ background: glareBg, opacity: glareOpacity, transform: `translateZ(${depth * 2.2}px)` }} />
      </motion.div>
    </div>
  );
}

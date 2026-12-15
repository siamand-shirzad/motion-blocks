// Sweep button: an outlined button whose fill follows your pointer. Hover in
// from any side and the colour sweeps in from that edge; leave through
// another side and it sweeps out that way, so the button feels like it is
// tracking the hand. The label inverts as the fill covers it. Keyboard focus
// sweeps in from the inline start (mirrored in RTL). It is an ordinary
// <button>; the sweep is decoration.

import { useRef, type ReactNode, type PointerEvent as ReactPointerEvent } from "react";
import { motion, useAnimate } from "motion/react";
import { ArrowRight } from "lucide-react";

import { cn } from "@/lib/cn";

export type SweepButtonProps = {
  children?: ReactNode;
  onClick?: () => void;
  /** Sweep from the side the pointer crosses; off always sweeps from the inline start. */
  directional?: boolean;
  /** Sweep time, in ms. */
  duration?: number;
  /** Corner radius in px. */
  corner?: number;
  /** Fill colour. */
  tone?: "primary" | "foreground" | "destructive";
  className?: string;
};

const FILL = { primary: "bg-primary", foreground: "bg-foreground", destructive: "bg-destructive" };
const INK = { primary: "text-primary-foreground", foreground: "text-background", destructive: "text-primary-foreground" };

type Side = { x: string; y: string };

/** The edge of the box nearest to a point, as the offset that parks the fill just past it. */
function sideOf(e: ReactPointerEvent<HTMLElement>): Side {
  const r = e.currentTarget.getBoundingClientRect();
  const dl = e.clientX - r.left;
  const dr = r.right - e.clientX;
  const dt = (e.clientY - r.top) * (r.width / r.height); // scale so tall and wide edges compete fairly
  const db = (r.bottom - e.clientY) * (r.width / r.height);
  const min = Math.min(dl, dr, dt, db);
  if (min === dl) return { x: "-101%", y: "0%" };
  if (min === dr) return { x: "101%", y: "0%" };
  if (min === dt) return { x: "0%", y: "-101%" };
  return { x: "0%", y: "101%" };
}

export function SweepButton({ children = "Get started", onClick, directional = true, duration = 320, corner = 12, tone = "primary", className }: SweepButtonProps) {
  const [scope, animate] = useAnimate<HTMLSpanElement>();
  const ink = useRef<HTMLSpanElement>(null);
  const ease = [0.32, 0.72, 0, 1] as const;

  const startSide = (el: HTMLElement): Side => ({ x: getComputedStyle(el).direction === "rtl" ? "101%" : "-101%", y: "0%" });

  // The fill moves by an offset; the inverted label inside it moves by the opposite, so it stays put.
  const flip = (v: string) => (v.startsWith("-") ? v.slice(1) : v === "0%" ? v : `-${v}`);
  const move = (side: Side, time: number) => {
    if (!scope.current || !ink.current) return;
    const t = { duration: time, ease };
    animate(scope.current, { x: side.x, y: side.y }, t);
    animate(ink.current, { x: flip(side.x), y: flip(side.y) }, t);
  };
  const enter = (from: Side) => {
    move(from, 0);
    // Next frame, so the jump to the entry edge lands before the sweep starts.
    requestAnimationFrame(() => move({ x: "0%", y: "0%" }, duration / 1000));
  };
  const leave = (to: Side) => move(to, duration / 1000);

  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileTap={{ scale: 0.97 }}
      onPointerEnter={(e) => e.pointerType === "mouse" && enter(directional ? sideOf(e) : startSide(e.currentTarget))}
      onPointerLeave={(e) => e.pointerType === "mouse" && leave(directional ? sideOf(e) : startSide(e.currentTarget))}
      onFocus={(e) => e.currentTarget.matches(":focus-visible") && enter(startSide(e.currentTarget))}
      onBlur={(e) => leave(startSide(e.currentTarget))}
      style={{ borderRadius: corner }}
      className={cn(
        "group relative inline-flex h-11 select-none items-center justify-center overflow-hidden border-2 border-foreground/80 bg-transparent px-6 text-sm font-semibold text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
        tone === "primary" && "border-primary text-primary",
        tone === "destructive" && "border-destructive text-destructive",
        className,
      )}
    >
      <Label>{children}</Label>
      {/* The fill carries an inverted copy of the label, so the text changes colour exactly at the fill's edge. */}
      <span ref={scope} aria-hidden className={cn("absolute inset-0 overflow-hidden", FILL[tone])} style={{ transform: "translateX(-101%)" }}>
        <span ref={ink} className={cn("absolute inset-0 flex items-center justify-center", INK[tone])} style={{ transform: "translateX(101%)" }}>
          <Label>{children}</Label>
        </span>
      </span>
    </motion.button>
  );
}

function Label({ children }: { children: ReactNode }) {
  return (
    <span className="relative inline-flex items-center gap-2 whitespace-nowrap">
      {children}
      <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5" aria-hidden />
    </span>
  );
}

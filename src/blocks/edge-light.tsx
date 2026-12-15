// Edge light: a card whose border catches light from the pointer. A soft spot
// of the primary colour slides along the edge nearest the pointer, even
// before the pointer reaches the card, with a fainter wash across the inside,
// so a grid of these cards glows where you move. Keyboard focus inside a card
// lights its whole edge. The light just follows the pointer (no animation
// loop); pointer reads are batched into one animation frame.

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

import { cn } from "@/lib/cn";

export type EdgeLightProps = {
  children?: ReactNode;
  /** Radius of the light spot in px. */
  radius?: number;
  /** Strength of the light, 0 to 100. */
  intensity?: number;
  /** Corner radius in px. */
  corner?: number;
  /** Border width in px. */
  border?: number;
  className?: string;
};

const OFF = "-9999px";

export function EdgeLight({ children, radius = 160, intensity = 80, corner = 18, border = 1.5, className }: EdgeLightProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let frame = 0;
    let last: { x: number; y: number } | null = null;
    const paint = () => {
      frame = 0;
      if (!last) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty("--edge-x", `${last.x - r.left}px`);
      el.style.setProperty("--edge-y", `${last.y - r.top}px`);
    };
    const onMove = (e: PointerEvent) => {
      last = { x: e.clientX, y: e.clientY };
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const onLeave = () => {
      last = null;
      el.style.setProperty("--edge-x", OFF);
      el.style.setProperty("--edge-y", OFF);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  const strength = Math.max(0, Math.min(100, intensity));
  const spot = (size: number, mix: number) =>
    `radial-gradient(${size}px circle at var(--edge-x) var(--edge-y), color-mix(in oklch, var(--primary) ${mix}%, transparent), transparent 70%)`;
  const ringMask: CSSProperties = {
    padding: border,
    borderRadius: corner,
    mask: "linear-gradient(black, black) content-box exclude, linear-gradient(black, black)",
    WebkitMask: "linear-gradient(black, black) content-box, linear-gradient(black, black)",
    WebkitMaskComposite: "xor",
  };

  return (
    <div
      ref={ref}
      style={{ borderRadius: corner, ["--edge-x" as string]: OFF, ["--edge-y" as string]: OFF } as CSSProperties}
      className={cn("group/edge relative border bg-card shadow-card", className)}
    >
      {/* Inside wash. */}
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ borderRadius: corner, background: spot(radius * 1.4, strength * 0.12) }} />
      {/* The lit edge, painted on a ring masked out of a full layer. */}
      <div aria-hidden className="pointer-events-none absolute -inset-px" style={{ ...ringMask, background: spot(radius, strength) }} />
      {/* Focus inside lights the whole edge. */}
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-px opacity-0 transition-opacity duration-300 group-has-[:focus-visible]/edge:opacity-100"
        style={{ ...ringMask, background: `color-mix(in oklch, var(--primary) ${strength}%, transparent)` }}
      />
      <div className="relative">{children}</div>
    </div>
  );
}

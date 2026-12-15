// Glass bubble: a drop of liquid glass you drag across content to magnify it.
// Inside the bubble the content is redrawn larger and a touch more saturated,
// centred on the bubble, with a bright rim, a specular highlight and an inner
// shadow so it reads as a lens. It wobbles: moving fast stretches it along the
// direction of travel and it jiggles back to round when you stop, and a flick
// glides on until it bumps the edge. The bubble is a real button: arrow keys
// move it (Shift for bigger steps). The magnified copy is hidden from screen
// readers; the original content is untouched. Position and light are
// physical (the highlight is always top-left), so nothing needs mirroring in RTL.

import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { animate, motion, useMotionTemplate, useMotionValue, useSpring, useTransform, useVelocity } from "motion/react";

import { cn } from "@/lib/cn";

export type GlassBubbleProps = {
  children?: ReactNode;
  /** Bubble diameter, in px. */
  size?: number;
  /** Magnification inside the bubble. */
  magnify?: number;
  /** How much the bubble stretches when moving fast, 0 to 100. */
  squish?: number;
  className?: string;
};

function DefaultContent() {
  return (
    <div className="space-y-2 p-4">
      <div className="flex items-center gap-2">
        <span className="size-6 rounded-full bg-chart-2" />
        <div>
          <p className="text-xs font-semibold leading-none">Field notes</p>
          <p className="mt-0.5 text-[10px] text-muted-foreground">Iceland · Day 4</p>
        </div>
      </div>
      <p className="text-[11px] leading-relaxed text-foreground/80">
        Fog rolled off the glacier by noon and the lagoon turned the colour of sea glass. We counted
        eleven seals on the ice floes and one very curious arctic tern.
      </p>
      <div className="flex flex-wrap gap-1.5">
        {["Jökulsárlón", "Seals", "Glacier walk", "Tern"].map((t, i) => (
          <span key={t} className="rounded-full px-2 py-0.5 text-[10px] font-medium text-primary-foreground" style={{ background: `var(--chart-${i + 1})` }}>
            {t}
          </span>
        ))}
      </div>
    </div>
  );
}

export function GlassBubble({ children, size = 84, magnify = 1.6, squish = 50, className }: GlassBubbleProps) {
  const content = children ?? <DefaultContent />;
  const box = useRef<HTMLDivElement>(null);
  const [dims, setDims] = useState({ w: 320, h: 192 });
  const x = useMotionValue(120);
  const y = useMotionValue(60);
  const placed = useRef(false);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      setDims({ w, h });
      if (!placed.current) {
        placed.current = true;
        x.set(w * 0.55 - size / 2);
        y.set(h * 0.5 - size / 2);
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [size, x, y]);

  // Stretch along the direction of travel, then wobble back.
  const vx = useVelocity(x);
  const vy = useVelocity(y);
  const k = squish / 100;
  const sxRaw = useTransform(() => 1 + Math.min(0.35, Math.abs(vx.get()) / 2500) * k - Math.min(0.2, Math.abs(vy.get()) / 4000) * k);
  const syRaw = useTransform(() => 1 + Math.min(0.35, Math.abs(vy.get()) / 2500) * k - Math.min(0.2, Math.abs(vx.get()) / 4000) * k);
  const scaleX = useSpring(sxRaw, { stiffness: 300, damping: 9 });
  const scaleY = useSpring(syRaw, { stiffness: 300, damping: 9 });

  // The magnified copy: same size as the content, shifted so the bubble's centre stays put, then scaled about it.
  const left = useTransform(x, (v) => -v);
  const top = useTransform(y, (v) => -v);
  const ox = useTransform(x, (v) => v + size / 2);
  const oy = useTransform(y, (v) => v + size / 2);
  const origin = useMotionTemplate`${ox}px ${oy}px`;

  const nudge = (e: KeyboardEvent<HTMLButtonElement>) => {
    const step = e.shiftKey ? 32 : 10;
    const d: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const m = d[e.key];
    if (!m) return;
    e.preventDefault();
    const spring = { type: "spring" as const, stiffness: 400, damping: 30 };
    animate(x, Math.min(dims.w - size, Math.max(0, x.get() + m[0])), spring);
    animate(y, Math.min(dims.h - size, Math.max(0, y.get() + m[1])), spring);
  };

  return (
    <div ref={box} className={cn("relative h-48 w-80 max-w-full select-none overflow-hidden rounded-xl border bg-card", className)}>
      {content}
      <motion.button
        type="button"
        aria-label="Magnifying bubble. Arrow keys move it."
        onKeyDown={nudge}
        drag
        dragConstraints={box}
        dragElastic={0.15}
        dragTransition={{ power: 0.25, timeConstant: 220, bounceStiffness: 400, bounceDamping: 14 }}
        whileTap={{ scale: 1.06 }}
        style={{ x, y, width: size, height: size, scaleX, scaleY }}
        className="absolute left-0 top-0 cursor-grab touch-none rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:cursor-grabbing"
      >
        {/* Lens */}
        <span aria-hidden className="absolute inset-0 overflow-hidden rounded-full">
          <motion.span
            className="absolute block bg-card [filter:saturate(1.35)_contrast(1.05)]"
            style={{ left, top, width: dims.w, height: dims.h, scale: magnify, transformOrigin: origin }}
          >
            {content}
          </motion.span>
        </span>
        {/* Glass: rim, inner shadow, specular highlight and a soft caustic */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-full"
          style={{
            boxShadow:
              "inset 0 0 0 1px oklch(1 0 0 / 0.6), inset 0 -8px 16px oklch(0 0 0 / 0.12), inset 0 6px 12px oklch(1 0 0 / 0.35), 0 10px 24px -8px oklch(0 0 0 / 0.35)",
          }}
        />
        <span aria-hidden className="pointer-events-none absolute left-[18%] top-[12%] h-[22%] w-[38%] -rotate-[24deg] rounded-full bg-[radial-gradient(closest-side,oklch(1_0_0/0.85),transparent)]" />
        <span aria-hidden className="pointer-events-none absolute bottom-[10%] right-[20%] h-[10%] w-[26%] rounded-full bg-[radial-gradient(closest-side,oklch(1_0_0/0.35),transparent)]" />
      </motion.button>
    </div>
  );
}

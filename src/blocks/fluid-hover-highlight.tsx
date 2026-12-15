// Fluid hover highlight: ONE highlight lozenge shared by a whole list or row,
// which springs from item to item as the pointer (or keyboard focus) moves,
// instead of each item lighting up on its own. It never blinks between items:
// it fades and settles in where you enter, flows while you move (the edge
// facing the new item leads and the far edge trails, so it stretches like
// liquid along the direction of travel), and fades out where you leave.
// Moves are interruptible and pick up from wherever the lozenge is. Under
// reduced motion it snaps straight to the item with no stretch.
//
// Use the hook to wire any markup: spread `containerProps` on a positioned
// parent, `itemProps(key)` on each item, and render <FluidHoverHighlight
// state={...} /> inside the parent. Keyboard focus drives it too, so it
// doubles as a focus indicator (items keep their own focus ring).

import { useEffect, useRef, useState, type FocusEvent as ReactFocusEvent } from "react";
import { animate, motion, useMotionValue, useReducedMotion, useSpring, useTransform, type MotionValue } from "motion/react";

import { cn } from "@/lib/cn";

export type FluidHoverOptions = {
  /** How far the lozenge stretches between items, 0 (rigid) to 100. */
  stretch?: number;
  /** How lively each landing is, 0 (none) to 100. */
  bounce?: number;
};

export type FluidHoverState = {
  left: MotionValue<number>;
  top: MotionValue<number>;
  width: MotionValue<number>;
  height: MotionValue<number>;
  opacity: MotionValue<number>;
  scale: MotionValue<number>;
};

/** Wires one shared highlight to a container and its items. */
export function useFluidHover<C extends HTMLElement = HTMLElement>({ stretch = 55, bounce = 30 }: FluidHoverOptions = {}) {
  const reduce = useReducedMotion();
  const container = useRef<C>(null);
  const edges = {
    l: useMotionValue(0),
    r: useMotionValue(0),
    t: useMotionValue(0),
    b: useMotionValue(0),
  };
  const opacity = useSpring(0, { stiffness: 380, damping: 36 });
  const scale = useSpring(0.96, { stiffness: 420, damping: 30 });
  const width = useTransform(() => Math.max(0, edges.r.get() - edges.l.get()));
  const height = useTransform(() => Math.max(0, edges.b.get() - edges.t.get()));
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const shown = useRef(false);
  const live = useRef({ reduce, stretch, bounce });
  live.current = { reduce, stretch, bounce };

  const spring = (k: number) => {
    const zeta = 1 - (live.current.bounce / 100) * 0.5;
    return { type: "spring" as const, stiffness: k, damping: 2 * Math.sqrt(k) * zeta };
  };

  const moveTo = (el: HTMLElement, key: string) => {
    const host = container.current;
    if (!host) return;
    const c = host.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    // Relative to the padding box (absolute children start inside the border), plus any scroll.
    const ox = c.left + host.clientLeft - host.scrollLeft;
    const oy = c.top + host.clientTop - host.scrollTop;
    const next = { l: r.left - ox, r: r.right - ox, t: r.top - oy, b: r.bottom - oy };
    setActiveKey(key);
    const { reduce: calm, stretch: s } = live.current;
    if (!shown.current || calm) {
      // Appear (or, with reduced motion, move) in place: no flight from a stale spot.
      (Object.keys(next) as (keyof typeof next)[]).forEach((k) => {
        edges[k].stop();
        edges[k].set(next[k]);
      });
      if (calm) scale.jump(1);
      else scale.jump(0.96);
      shown.current = true;
      opacity.set(1);
      scale.set(1);
      return;
    }
    const fast = spring(560);
    const slow = spring(560 * (1 - 0.7 * (s / 100)));
    const goingRight = next.l + next.r > edges.l.get() + edges.r.get();
    const goingDown = next.t + next.b > edges.t.get() + edges.b.get();
    animate(edges.r, next.r, goingRight ? fast : slow);
    animate(edges.l, next.l, goingRight ? slow : fast);
    animate(edges.b, next.b, goingDown ? fast : slow);
    animate(edges.t, next.t, goingDown ? slow : fast);
    opacity.set(1);
    scale.set(1);
  };

  const hide = () => {
    shown.current = false;
    setActiveKey(null);
    opacity.set(0);
    if (!live.current.reduce) scale.set(0.96);
  };

  useEffect(() => () => Object.values(edges).forEach((v) => v.stop()), [edges.l, edges.r, edges.t, edges.b]);

  const state: FluidHoverState = { left: edges.l, top: edges.t, width, height, opacity, scale };

  return {
    state,
    activeKey,
    containerProps: {
      ref: container,
      onPointerLeave: hide,
      onBlur: (e: ReactFocusEvent<C>) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) hide();
      },
    },
    itemProps: (key: string) => ({
      "data-fluid-active": activeKey === key ? "" : undefined,
      onPointerEnter: (e: { currentTarget: HTMLElement }) => moveTo(e.currentTarget, key),
      onFocus: (e: { currentTarget: HTMLElement }) => moveTo(e.currentTarget, key),
    }),
  };
}

export type FluidHoverHighlightProps = {
  state: FluidHoverState;
  /** "glass" is a frosted lozenge with a specular rim; "solid" is a flat muted fill. */
  variant?: "glass" | "solid";
  /** Corner radius in px. */
  corner?: number;
  className?: string;
};

/** The shared highlight. Render it inside the container that has `containerProps`. */
export function FluidHoverHighlight({ state, variant = "glass", corner = 12, className }: FluidHoverHighlightProps) {
  return (
    <motion.span
      aria-hidden
      className={cn("pointer-events-none absolute left-0 top-0", variant === "solid" && "bg-muted", className)}
      style={{
        x: state.left,
        y: state.top,
        width: state.width,
        height: state.height,
        opacity: state.opacity,
        scale: state.scale,
        borderRadius: corner,
        ...(variant === "glass"
          ? {
              background: "linear-gradient(180deg, color-mix(in oklch, var(--card) 70%, transparent), color-mix(in oklch, var(--card) 40%, transparent))",
              boxShadow:
                "inset 0 1px 1px color-mix(in oklch, var(--card) 90%, transparent), inset 0 0 0 1px color-mix(in oklch, var(--foreground) 6%, transparent)",
            }
          : {}),
      }}
    />
  );
}

// Glass button: an iOS 26 "Liquid Glass" button. The surface is a translucent,
// blurred and saturated slab with a specular rim; in Chromium the rim also
// bends the backdrop like the thick edge of a lens (an SVG displacement map
// used as a backdrop-filter), elsewhere it falls back to blur only.
// Pressing squeezes it to 0.96 and lights a soft glow under the finger; while
// held, the glass leans toward the pointer with an iOS rubber band and
// stretches a little in that direction, then springs back with a small pop.
// Drag far away and the press lets go (no click), like UIKit. It is a real
// <button>: Enter and Space press it with the same feedback, focus shows a ring.

import { useEffect, useId, useRef, useState, type ComponentPropsWithoutRef, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { motion, useMotionTemplate, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";

import { cn } from "@/lib/cn";

// ---- Liquid glass kit (inlined so this file stays self-contained) ---------

/** iOS rubber band: how far something moves when pulled `x` past a limit, for a range of size `d`. */
function rubber(x: number, d: number) {
  return Math.sign(x) * (1 - 1 / ((Math.abs(x) * 0.55) / d + 1)) * d;
}

/** Refraction is a Chromium extra: a backdrop-filter that points at an SVG filter. */
function canRefract() {
  if (typeof CSS === "undefined" || typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return CSS.supports("backdrop-filter", "url(#x)") && /Chrome\//.test(ua) && !/Firefox\//.test(ua);
}

/** Displacement map for a rounded box: neutral grey inside (no shift) and a red/green ramp at
 *  the rim that pulls the backdrop inward like the edge of a lens. The rgb values are data, not colours. */
function edgeMap(w: number, h: number, radius: number) {
  const r = Math.min(radius, w / 2, h / 2);
  const e = Math.max(4, Math.min(22, Math.min(w, h) * 0.28));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><linearGradient id="r" x2="1"><stop offset="0" stop-color="rgb(255,0,0)"/><stop offset="1" stop-color="rgb(0,0,0)"/></linearGradient><linearGradient id="g" x2="0" y2="1"><stop offset="0" stop-color="rgb(0,255,0)"/><stop offset="1" stop-color="rgb(0,0,0)"/></linearGradient><filter id="b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${e / 2.4}"/></filter></defs><rect width="${w}" height="${h}" fill="url(#r)"/><rect width="${w}" height="${h}" fill="url(#g)" style="mix-blend-mode:screen"/><rect x="${e}" y="${e}" width="${Math.max(0, w - 2 * e)}" height="${Math.max(0, h - 2 * e)}" rx="${Math.max(0, r - e)}" fill="rgb(128,128,128)" filter="url(#b)"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/** The glass material: fills its positioned parent. Blur + saturate always; lensing where supported. */
function LiquidGlass({ radius, blur = 12, refraction = 40, tint, className }: { radius: number; blur?: number; refraction?: number; tint?: string; className?: string }) {
  const id = `lg${useId().replace(/[^\w-]/g, "")}`;
  const ref = useRef<HTMLSpanElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [lens, setLens] = useState(false);
  useEffect(() => {
    setLens(canRefract());
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBox({ w: Math.round(el.offsetWidth), h: Math.round(el.offsetHeight) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const on = lens && refraction > 0 && box.w > 0 && box.h > 0;
  const blurFilter = `blur(${blur}px) saturate(1.8)`;
  return (
    <span ref={ref} aria-hidden className={cn("pointer-events-none absolute inset-0", className)} style={{ borderRadius: radius }}>
      {on && (
        <svg className="absolute size-0">
          <filter id={id} x="0" y="0" width={box.w} height={box.h} filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feImage href={edgeMap(box.w, box.h, radius)} x="0" y="0" width={box.w} height={box.h} preserveAspectRatio="none" result="map" />
            <feDisplacementMap in="SourceGraphic" in2="map" scale={refraction} xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </svg>
      )}
      <span className="absolute inset-0" style={{ borderRadius: radius, backdropFilter: blurFilter, WebkitBackdropFilter: blurFilter, background: tint ?? "color-mix(in oklch, var(--card) 32%, transparent)" }} />
      {on && <span className="absolute inset-0" style={{ borderRadius: radius, backdropFilter: `url(#${id})` }} />}
      {/* Specular rim: a bright top-left edge fading round to a softer bottom-right one. */}
      <span
        className="absolute inset-0"
        style={{
          borderRadius: radius,
          padding: 1,
          background: "linear-gradient(135deg, color-mix(in oklch, var(--card) 95%, transparent), color-mix(in oklch, var(--card) 15%, transparent) 40%, transparent 60%, color-mix(in oklch, var(--card) 70%, transparent))",
          WebkitMask: "linear-gradient(black, black) content-box, linear-gradient(black, black)",
          WebkitMaskComposite: "xor",
          mask: "linear-gradient(black, black) content-box exclude, linear-gradient(black, black)",
        }}
      />
      <span className="absolute inset-0" style={{ borderRadius: radius, boxShadow: "inset 0 1px 1px color-mix(in oklch, var(--card) 60%, transparent), inset 0 -2px 6px color-mix(in oklch, var(--foreground) 6%, transparent)" }} />
    </span>
  );
}

// ---- Button ----------------------------------------------------------------

export type GlassButtonProps = Omit<ComponentPropsWithoutRef<"button">, "children"> & {
  children?: ReactNode;
  /** An icon drawn before the label (or alone, with size "icon"). */
  icon?: ReactNode;
  /** "clear" is see-through glass; "tinted" mixes in the primary colour. */
  variant?: "clear" | "tinted";
  size?: "md" | "lg" | "icon";
  /** Backdrop blur in px. */
  blur?: number;
  /** How strongly the rim bends the backdrop, in px (Chromium only). */
  refraction?: number;
  /** How lively the release is, 0 (none) to 100. */
  bounce?: number;
};

const SIZES = {
  md: "h-11 gap-2 px-5 text-sm",
  lg: "h-14 gap-2.5 px-7 text-base",
  icon: "size-12 justify-center",
};

export function GlassButton({
  children = "Continue",
  icon,
  variant = "clear",
  size = "md",
  blur = 12,
  refraction = 40,
  bounce = 50,
  className,
  disabled,
  onClick,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onKeyDown,
  onKeyUp,
  ...rest
}: GlassButtonProps) {
  const reduce = useReducedMotion();
  const spring = reduce ? { stiffness: 700, damping: 70 } : { stiffness: 420, damping: Math.max(13, 34 - bounce * 0.2) };
  const press = useSpring(1, spring);
  const x = useSpring(0, spring);
  const y = useSpring(0, spring);
  // Lean = stretch along the pull and thin out across it, like a drop of liquid.
  const scaleX = useTransform(() => press.get() * (1 + Math.abs(x.get()) / 80 - Math.abs(y.get()) / 160));
  const scaleY = useTransform(() => press.get() * (1 + Math.abs(y.get()) / 60 - Math.abs(x.get()) / 200));
  const gx = useMotionValue(0);
  const gy = useMotionValue(0);
  const glow = useSpring(0, { stiffness: 300, damping: 32 });
  const glowBg = useMotionTemplate`radial-gradient(90px circle at ${gx}px ${gy}px, color-mix(in oklch, var(--card) 60%, transparent), transparent 70%)`;

  const held = useRef<{ id: number; rect: DOMRect; cancelled: boolean } | null>(null);
  const suppressClick = useRef(false);

  const engage = (on: boolean) => {
    press.set(on ? 0.96 : 1);
    glow.set(on ? 1 : 0);
  };
  const release = () => {
    held.current = null;
    engage(false);
    x.set(0);
    y.set(0);
  };

  const radius = 999;
  const tint = variant === "tinted" ? "color-mix(in oklch, var(--primary) 62%, transparent)" : undefined;

  return (
    <button
      type="button"
      disabled={disabled}
      {...rest}
      className={cn(
        "group relative inline-flex shrink-0 touch-none select-none rounded-full font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-45",
        variant === "tinted" ? "text-primary-foreground" : "text-foreground",
        className,
      )}
      onPointerDown={(e: ReactPointerEvent<HTMLButtonElement>) => {
        onPointerDown?.(e);
        if (disabled || e.defaultPrevented || (e.pointerType === "mouse" && e.button !== 0)) return;
        const rect = e.currentTarget.getBoundingClientRect();
        held.current = { id: e.pointerId, rect, cancelled: false };
        suppressClick.current = false;
        e.currentTarget.setPointerCapture(e.pointerId);
        gx.set(e.clientX - rect.left);
        gy.set(e.clientY - rect.top);
        engage(true);
      }}
      onPointerMove={(e: ReactPointerEvent<HTMLButtonElement>) => {
        onPointerMove?.(e);
        const h = held.current;
        if (!h || h.id !== e.pointerId) return;
        const { rect } = h;
        gx.set(e.clientX - rect.left);
        gy.set(e.clientY - rect.top);
        // Past ~56px outside the button the press lets go, and comes back if you return.
        const out = Math.max(rect.left - e.clientX, e.clientX - rect.right, rect.top - e.clientY, e.clientY - rect.bottom);
        const cancelled = out > 56;
        if (cancelled !== h.cancelled) {
          h.cancelled = cancelled;
          engage(!cancelled);
        }
        if (reduce) return;
        x.set(rubber(e.clientX - (rect.left + rect.width / 2), 7));
        y.set(rubber(e.clientY - (rect.top + rect.height / 2), 5));
      }}
      onPointerUp={(e: ReactPointerEvent<HTMLButtonElement>) => {
        onPointerUp?.(e);
        suppressClick.current = held.current?.cancelled ?? false;
        release();
      }}
      onPointerCancel={(e: ReactPointerEvent<HTMLButtonElement>) => {
        onPointerCancel?.(e);
        release();
      }}
      onKeyDown={(e: KeyboardEvent<HTMLButtonElement>) => {
        onKeyDown?.(e);
        if ((e.key === " " || e.key === "Enter") && !e.repeat) {
          suppressClick.current = false;
          gx.set(e.currentTarget.offsetWidth / 2);
          gy.set(e.currentTarget.offsetHeight / 2);
          engage(true);
        }
      }}
      onKeyUp={(e: KeyboardEvent<HTMLButtonElement>) => {
        onKeyUp?.(e);
        if (e.key === " " || e.key === "Enter") engage(false);
      }}
      onBlur={() => release()}
      onClick={(e) => {
        if (suppressClick.current) {
          suppressClick.current = false;
          return;
        }
        onClick?.(e);
      }}
    >
      <motion.span style={{ scaleX, scaleY, x, y }} className={cn("relative flex w-full items-center rounded-full shadow-raised", SIZES[size])}>
        <LiquidGlass radius={radius} blur={blur} refraction={refraction} tint={tint} />
        <motion.span aria-hidden className="pointer-events-none absolute inset-0 rounded-full" style={{ background: glowBg, opacity: glow }} />
        {icon && <span className="relative flex shrink-0 [&_svg]:size-[1.15em]">{icon}</span>}
        {size !== "icon" && <span className="relative whitespace-nowrap">{children}</span>}
        {size === "icon" && <span className="sr-only">{children}</span>}
      </motion.span>
    </button>
  );
}

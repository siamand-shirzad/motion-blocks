// Glass toolbar: a floating Liquid Glass toolbar (iOS 26 / macOS Tahoe style)
// with grouped icon buttons. Hovering doesn't light each button separately:
// one soft lozenge flows between them, its leading edge springing ahead and
// the trailing edge catching up so it stretches like liquid, and a small
// glass tooltip rides above it with the tool's name. Buttons dip on press;
// tools in a "pick one" group show a tinted selected state.
// A real role="toolbar" with roving focus (arrows mirrored in RTL, Home/End);
// keyboard focus drives the lozenge and tooltip too. Reduced motion snaps.

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { animate, motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";

import { Eraser, Highlighter, PenLine, Redo2, Share, Type, Undo2 } from "lucide-react";

import { cn } from "@/lib/cn";

// ---- Liquid glass kit (inlined so this file stays self-contained) ---------

function canRefract() {
  if (typeof CSS === "undefined" || typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return CSS.supports("backdrop-filter", "url(#x)") && /Chrome\//.test(ua) && !/Firefox\//.test(ua);
}

/** Displacement map: neutral inside, a ramp at the rim that pulls the backdrop inward. Values are data, not colours. */
function edgeMap(w: number, h: number, radius: number) {
  const r = Math.min(radius, w / 2, h / 2);
  const e = Math.max(4, Math.min(22, Math.min(w, h) * 0.28));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><linearGradient id="r" x2="1"><stop offset="0" stop-color="rgb(255,0,0)"/><stop offset="1" stop-color="rgb(0,0,0)"/></linearGradient><linearGradient id="g" x2="0" y2="1"><stop offset="0" stop-color="rgb(0,255,0)"/><stop offset="1" stop-color="rgb(0,0,0)"/></linearGradient><filter id="b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${e / 2.4}"/></filter></defs><rect width="${w}" height="${h}" fill="url(#r)"/><rect width="${w}" height="${h}" fill="url(#g)" style="mix-blend-mode:screen"/><rect x="${e}" y="${e}" width="${Math.max(0, w - 2 * e)}" height="${Math.max(0, h - 2 * e)}" rx="${Math.max(0, r - e)}" fill="rgb(128,128,128)" filter="url(#b)"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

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

// ---- Toolbar -----------------------------------------------------------------

export type GlassTool = {
  id: string;
  label: string;
  icon: ReactNode;
  /** Tools sharing a group name act like radio buttons: one stays selected. */
  pick?: string;
  disabled?: boolean;
};

export type GlassToolbarProps = {
  /** Groups of tools, drawn with a hairline between groups. */
  groups?: GlassTool[][];
  /** Selected tool per pick group, e.g. { brush: "pen" }. */
  picked?: Record<string, string>;
  onAction?: (tool: GlassTool) => void;
  /** Accessible name. */
  label?: string;
  /** How far the hover lozenge stretches between tools, 0 (rigid) to 100. */
  stretch?: number;
  /** How lively each landing is, 0 (none) to 100. */
  bounce?: number;
  /** Show the floating name above the hovered tool. */
  tooltips?: boolean;
  /** Lensing strength of the rim in px (Chromium only). */
  refraction?: number;
  className?: string;
};

const DEFAULT_GROUPS: GlassTool[][] = [
  [
    { id: "undo", label: "Undo", icon: <Undo2 /> },
    { id: "redo", label: "Redo", icon: <Redo2 /> },
  ],
  [
    { id: "pen", label: "Pen", icon: <PenLine />, pick: "brush" },
    { id: "marker", label: "Highlighter", icon: <Highlighter />, pick: "brush" },
    { id: "eraser", label: "Eraser", icon: <Eraser />, pick: "brush" },
  ],
  [
    { id: "text", label: "Add text", icon: <Type /> },
    { id: "share", label: "Share", icon: <Share /> },
  ],
];

export function GlassToolbar({
  groups = DEFAULT_GROUPS,
  picked = { brush: "pen" },
  onAction,
  label = "Tools",
  stretch = 55,
  bounce = 30,
  tooltips = true,
  refraction = 30,
  className,
}: GlassToolbarProps) {
  const reduce = useReducedMotion();
  const pickId = useId();
  const flat = groups.flat();
  const [focusIndex, setFocusIndex] = useState(0);
  const [hover, setHover] = useState<GlassTool | null>(null);
  const [pressing, setPressing] = useState<string | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  const buttons = useRef<Record<string, HTMLButtonElement | null>>({});

  const l = useMotionValue(0);
  const r = useMotionValue(0);
  const width = useTransform(() => Math.max(0, r.get() - l.get()));
  const centre = useTransform(() => (l.get() + r.get()) / 2);
  const opacity = useSpring(0, { stiffness: 380, damping: 36 });
  const scale = useSpring(0.9, { stiffness: 420, damping: 28 });
  const shown = useRef(false);

  const spring = (k: number) => ({ type: "spring" as const, stiffness: k, damping: 2 * Math.sqrt(k) * (1 - (bounce / 100) * 0.5) });
  const moveTo = (tool: GlassTool) => {
    const el = buttons.current[tool.id];
    const host = bar.current;
    if (!el || !host) return;
    const origin = host.getBoundingClientRect().left;
    const box = el.getBoundingClientRect();
    const nl = box.left - origin;
    const nr = box.right - origin;
    setHover(tool);
    if (!shown.current || reduce) {
      l.stop();
      r.stop();
      l.set(nl);
      r.set(nr);
      if (!shown.current && !reduce) scale.jump(0.9);
      shown.current = true;
      opacity.set(1);
      scale.set(1);
      return;
    }
    const right = nl + nr > l.get() + r.get();
    const fast = spring(560);
    const slow = spring(560 * (1 - 0.72 * (stretch / 100)));
    animate(r, nr, right ? fast : slow);
    animate(l, nl, right ? slow : fast);
  };
  const hide = () => {
    shown.current = false;
    setHover(null);
    opacity.set(0);
    if (!reduce) scale.set(0.9);
  };
  useEffect(() => () => {
    l.stop();
    r.stop();
  }, [l, r]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const live = flat.map((t, i) => ({ t, i })).filter(({ t }) => !t.disabled);
    if (!live.length) return;
    const at = Math.max(0, live.findIndex(({ i }) => i === focusIndex));
    let next = at;
    if (e.key === (rtl ? "ArrowLeft" : "ArrowRight")) next = (at + 1) % live.length;
    else if (e.key === (rtl ? "ArrowRight" : "ArrowLeft")) next = (at - 1 + live.length) % live.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = live.length - 1;
    else return;
    e.preventDefault();
    const target = live[next];
    setFocusIndex(target.i);
    buttons.current[target.t.id]?.focus();
  };

  return (
    <div className={cn("relative inline-flex", className)}>
      {tooltips && (
        // Grows from just above the bar. Scale, not opacity: a fading parent would cut the glass off from its backdrop.
        <motion.div aria-hidden className="pointer-events-none absolute -top-2 left-0 z-20" style={{ x: centre, scale: opacity }}>
          <span className="absolute bottom-0 left-0 flex h-7 -translate-x-1/2 items-center whitespace-nowrap rounded-full px-2.5 text-xs font-medium text-foreground shadow-raised">
            <LiquidGlass radius={999} blur={16} refraction={0} tint="color-mix(in oklch, var(--card) 60%, transparent)" />
            <span className="relative">{hover?.label}</span>
          </span>
        </motion.div>
      )}
      <div
        ref={bar}
        role="toolbar"
        aria-label={label}
        onKeyDown={onKeyDown}
        onPointerLeave={hide}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) hide();
        }}
        className="relative flex items-center gap-0.5 rounded-full p-1.5 shadow-raised"
      >
        <LiquidGlass radius={999} blur={14} refraction={refraction} />
        <motion.span
          aria-hidden
          className="pointer-events-none absolute inset-y-1.5 left-0 rounded-full"
          style={{ x: l, width, opacity, scale, background: "color-mix(in oklch, var(--foreground) 9%, transparent)", boxShadow: "inset 0 1px 1px color-mix(in oklch, var(--card) 60%, transparent)" }}
        />
        {groups.map((group, g) => (
          <div key={g} role="group" className="flex items-center gap-0.5">
            {g > 0 && <span aria-hidden className="mx-1 h-6 w-px bg-foreground/15" />}
            {group.map((tool) => {
              const i = flat.indexOf(tool);
              const selected = tool.pick ? picked[tool.pick] === tool.id : undefined;
              return (
                <button
                  key={tool.id}
                  ref={(el) => {
                    buttons.current[tool.id] = el;
                  }}
                  type="button"
                  aria-label={tool.label}
                  aria-pressed={selected}
                  disabled={tool.disabled}
                  tabIndex={i === focusIndex ? 0 : -1}
                  onPointerEnter={() => moveTo(tool)}
                  onFocus={() => {
                    setFocusIndex(i);
                    moveTo(tool);
                  }}
                  onPointerDown={() => setPressing(tool.id)}
                  onPointerUp={() => setPressing(null)}
                  onPointerLeave={() => setPressing(null)}
                  onClick={() => onAction?.(tool)}
                  className={cn(
                    "relative flex size-10 items-center justify-center rounded-full outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-35",
                    selected ? "text-primary-foreground" : "text-foreground",
                  )}
                >
                  {selected && (
                    <motion.span
                      layoutId={`${pickId}-${tool.pick}`}
                      className="absolute inset-1 rounded-full bg-primary shadow-card"
                      transition={{ type: "spring", stiffness: 500, damping: reduce ? 60 : 32 }}
                    />
                  )}
                  <motion.span
                    className="relative flex [&_svg]:size-[1.15rem]"
                    animate={{ scale: pressing === tool.id ? 0.82 : 1 }}
                    transition={{ type: "spring", stiffness: 600, damping: reduce ? 60 : 20 }}
                  >
                    {tool.icon}
                  </motion.span>
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

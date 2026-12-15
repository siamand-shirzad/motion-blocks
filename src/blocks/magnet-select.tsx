// Magnet select: a segmented choice whose hover highlight behaves like a
// magnet. The soft highlight follows the pointer, but the closer it gets to an
// option's centre the harder it is pulled in, so it glides freely between
// options and clicks into place over one. The label under the pointer leans
// toward it a little too. Pressing moves the solid selection pill there with a
// spring (shared layout).
// Accessibility: a role="radiogroup" of role="radio" buttons with roving
// tabindex; ← → (mirrored in RTL), Home and End move and select. The magnet is
// pointer-only decoration; reduced motion keeps the highlight still.

import { useId, useRef, useState, type ComponentType, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring } from "motion/react";

import { cn } from "@/lib/cn";

export type MagnetOption = { value: string; label: string; hint?: string; icon?: ComponentType<{ className?: string }> };

export type MagnetSelectProps = {
  options?: MagnetOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  label?: string;
  /** How hard options pull the highlight, 0 (follows the pointer) to 100 (snaps). */
  strength?: number;
  /** How lively the selection pill lands, 0 (none) to 100. */
  bounce?: number;
  /** Corner radius in px. */
  corner?: number;
  className?: string;
};

const DEFAULT_OPTIONS: MagnetOption[] = [
  { value: "standard", label: "Standard", hint: "Free" },
  { value: "express", label: "Express", hint: "$9" },
  { value: "overnight", label: "Overnight", hint: "$24" },
];

export function MagnetSelect({
  options = DEFAULT_OPTIONS,
  value: controlled,
  defaultValue,
  onChange,
  label = "Options",
  strength = 60,
  bounce = 30,
  corner = 14,
  className,
}: MagnetSelectProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const reduce = useReducedMotion();
  const [inner, setInner] = useState(defaultValue ?? options[0]?.value);
  const value = controlled ?? inner;
  const root = useRef<HTMLDivElement>(null);
  const btns = useRef<(HTMLButtonElement | null)[]>([]);
  const [hovering, setHovering] = useState(false);
  const [lean, setLean] = useState<{ i: number; dx: number } | null>(null);

  const spring = { stiffness: 520, damping: 38, mass: 0.6 };
  const hx = useSpring(useMotionValue(0), spring);
  const hw = useSpring(useMotionValue(0), spring);

  const select = (v: string) => {
    setInner(v);
    onChange?.(v);
  };

  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const box = root.current?.getBoundingClientRect();
    if (!box) return;
    const px = e.clientX - box.left;
    // Find the nearest option.
    let best = 0;
    let bestDist = Infinity;
    const rects = btns.current.map((b) => b?.getBoundingClientRect());
    rects.forEach((r, i) => {
      if (!r) return;
      const c = r.left - box.left + r.width / 2;
      if (Math.abs(px - c) < bestDist) {
        bestDist = Math.abs(px - c);
        best = i;
      }
    });
    const r = rects[best];
    if (!r) return;
    const c = r.left - box.left + r.width / 2;
    // Pull grows as the pointer nears the centre: a magnet, not a lerp.
    const near = 1 - Math.min(1, bestDist / (r.width / 2));
    const pull = reduce ? 1 : Math.min(1, (strength / 100) * (0.55 + near * 0.9));
    const centre = px + (c - px) * pull;
    const first = !hovering;
    hx.set(centre - r.width / 2);
    hw.set(r.width);
    if (first) {
      hx.jump(centre - r.width / 2);
      hw.jump(r.width);
    }
    setHovering(true);
    setLean(reduce ? null : { i: best, dx: Math.max(-4, Math.min(4, (px - c) * 0.08)) });
  };

  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const at = options.findIndex((o) => o.value === value);
    let next = -1;
    if (e.key === (rtl ? "ArrowLeft" : "ArrowRight") || e.key === "ArrowDown") next = (at + 1) % options.length;
    else if (e.key === (rtl ? "ArrowRight" : "ArrowLeft") || e.key === "ArrowUp") next = (at - 1 + options.length) % options.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = options.length - 1;
    if (next < 0) return;
    e.preventDefault();
    select(options[next].value);
    btns.current[next]?.focus();
  };

  return (
    <div
      ref={root}
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKey}
      onPointerMove={onMove}
      onPointerLeave={() => {
        setHovering(false);
        setLean(null);
      }}
      style={{ borderRadius: corner + 4 }}
      className={cn("relative inline-flex items-stretch gap-1 border bg-muted/60 p-1 shadow-card", className)}
    >
      <motion.span
        aria-hidden
        className="pointer-events-none absolute top-1 bottom-1 left-0 bg-background/70 ring-1 ring-border"
        style={{ x: hx, width: hw, borderRadius: corner }}
        animate={{ opacity: hovering ? 1 : 0 }}
        transition={{ duration: 0.15 }}
      />
      {options.map((o, i) => {
        const selected = o.value === value;
        const Icon = o.icon;
        return (
          <button
            key={o.value}
            ref={(el) => {
              btns.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => select(o.value)}
            style={{ borderRadius: corner }}
            className="relative flex min-h-11 min-w-20 flex-1 items-center justify-center px-3 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            {selected && (
              <motion.span
                layoutId={`${uid}-pill`}
                className="absolute inset-0 bg-card shadow-raised ring-1 ring-border"
                style={{ borderRadius: corner }}
                transition={{ type: "spring", stiffness: 480, damping: 36 - bounce * 0.22 }}
              />
            )}
            <motion.span
              className="relative flex flex-col items-center leading-tight"
              animate={{ x: lean?.i === i ? lean.dx : 0 }}
              transition={{ type: "spring", stiffness: 400, damping: 22 }}
            >
              <span className={cn("flex items-center gap-1.5 text-sm font-medium transition-colors", selected ? "text-foreground" : "text-muted-foreground")}>
                {Icon && <Icon className={cn("size-4", selected && "text-primary")} />}
                {o.label}
              </span>
              {o.hint && <span className="text-[11px] text-muted-foreground">{o.hint}</span>}
            </motion.span>
          </button>
        );
      })}
    </div>
  );
}

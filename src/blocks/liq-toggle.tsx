// Liquid toggle: a switch whose knob behaves like a bead of liquid. Pressing
// squashes it; flipping sends it across on a spring while a second, lazier
// droplet trails behind and is pulled back in through a gooey neck (an SVG
// blur + alpha-threshold filter), so the knob seems to stretch and recombine.
// It is a <button role="switch"> with aria-checked, so Space and Enter flip
// it. The knob travels toward the inline end when on, so it mirrors in RTL.
// With reduced motion the droplet stays inside the knob.

import { useEffect, useId, useState } from "react";
import { motion, useReducedMotion, useSpring, useTransform } from "motion/react";

import { cn } from "@/lib/cn";

export type LiquidToggleProps = {
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  /** Track width in px; the height follows. */
  size?: number;
  /** How thick the liquid is (goo blur), 0 (crisp) to 10. */
  viscosity?: number;
  /** How far the droplet lags behind, 0 (none) to 100. */
  lag?: number;
  label?: string;
  disabled?: boolean;
  className?: string;
};

export function LiquidToggle({
  checked: controlled,
  defaultChecked = false,
  onCheckedChange,
  size = 60,
  viscosity = 4,
  lag = 55,
  label = "Toggle",
  disabled,
  className,
}: LiquidToggleProps) {
  const filterId = `liq-${useId().replace(/:/g, "")}`;
  const [inner, setInner] = useState(defaultChecked);
  const on = controlled ?? inner;
  const reduce = useReducedMotion();

  const height = Math.round(size * 0.58);
  const pad = 3;
  const knob = height - pad * 2;
  const travel = size - knob - pad * 2;

  const lead = useSpring(on ? travel : 0, { stiffness: 520, damping: 30 });
  const trail = useSpring(on ? travel : 0, { stiffness: 260 - lag * 1.6, damping: 26 - lag * 0.08 });
  useEffect(() => {
    const to = on ? travel : 0;
    if (reduce) {
      lead.jump(to);
      trail.jump(to);
    } else {
      lead.set(to);
      trail.set(to);
    }
  }, [on, travel, reduce, lead, trail]);
  const leadPos = useTransform(lead, (v) => `${v + pad}px`);
  const trailPos = useTransform(trail, (v) => `${v + pad + knob * 0.15}px`);
  const [pressed, setPressed] = useState(false);

  const flip = () => {
    if (disabled) return;
    setInner(!on);
    onCheckedChange?.(!on);
  };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={flip}
      onPointerDown={() => setPressed(true)}
      onPointerUp={() => setPressed(false)}
      onPointerLeave={() => setPressed(false)}
      onPointerCancel={() => setPressed(false)}
      style={{ width: size, height }}
      className={cn(
        "relative shrink-0 rounded-full transition-colors duration-300 outline-none after:absolute after:-inset-x-1 after:-inset-y-2.5 focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50",
        on ? "bg-primary" : "bg-muted shadow-[inset_0_0_0_1px_var(--border)]",
        className,
      )}
    >
      <svg aria-hidden className="absolute size-0">
        <defs>
          <filter id={filterId}>
            <feGaussianBlur in="SourceGraphic" stdDeviation={viscosity} result="blur" />
            <feColorMatrix in="blur" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -8" result="goo" />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
      </svg>
      {/* Both beads share the goo filter, then one soft shadow under the merged shape. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{ filter: `${viscosity > 0 ? `url(#${filterId}) ` : ""}drop-shadow(0 1px 2px oklch(0 0 0 / 0.22))` }}
      >
        <motion.span
          className="absolute rounded-full bg-card"
          style={{ insetInlineStart: trailPos, top: pad + knob * 0.15, width: knob * 0.7, height: knob * 0.7 }}
        />
        <motion.span
          className="absolute rounded-full bg-card"
          style={{ insetInlineStart: leadPos, top: pad, width: knob, height: knob }}
          animate={{ scaleX: pressed ? 1.18 : 1, scaleY: pressed ? 0.88 : 1 }}
          transition={{ type: "spring", stiffness: 500, damping: 20 }}
        />
      </span>
    </button>
  );
}

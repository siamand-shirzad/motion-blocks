// Budget slider: set an amount against a limit and see what it means as you
// drag. The figure counts to the new value on a spring, the fill shifts from
// calm to warning to over-budget as it passes the two thresholds (marked by
// notches on the track), and a status line swaps in with each zone; crossing
// into the red gives the thumb a small shake. The thumb is a role="slider"
// with an aria-valuetext that includes the zone, and the usual arrows,
// PageUp/PageDown, Home and End. Logical insets mirror it in RTL.

import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, motion, useAnimationControls, useReducedMotion, useSpring, useTransform } from "motion/react";

import { cn } from "@/lib/cn";

export type BudgetSliderProps = {
  value?: number;
  defaultValue?: number;
  onChange?: (value: number) => void;
  /** The top of the track: the money available. */
  limit?: number;
  step?: number;
  /** Where the warning zone starts, as a % of the limit. */
  warnAt?: number;
  /** Where the over-budget zone starts, as a % of the limit. */
  dangerAt?: number;
  /** How lively the figure and thumb settle, 0 (none) to 100. */
  bounce?: number;
  label?: string;
  currency?: string;
  disabled?: boolean;
  className?: string;
};

type Zone = "safe" | "warn" | "danger";
const ZONE_TEXT: Record<Zone, string> = { safe: "Comfortably within budget", warn: "Getting tight", danger: "Over your comfort line" };
const ZONE_FILL: Record<Zone, string> = { safe: "bg-success", warn: "bg-warning", danger: "bg-destructive" };
const ZONE_TEXT_CLASS: Record<Zone, string> = { safe: "text-success", warn: "text-warning", danger: "text-destructive" };

export function BudgetSlider({
  value: controlled,
  defaultValue = 800,
  onChange,
  limit = 2000,
  step = 25,
  warnAt = 60,
  dangerAt = 85,
  bounce = 30,
  label = "Budget",
  currency = "$",
  disabled,
  className,
}: BudgetSliderProps) {
  const [inner, setInner] = useState(defaultValue);
  const value = controlled ?? inner;
  const live = useRef({ value, onChange });
  live.current = { value, onChange };
  const reduce = useReducedMotion();

  const pct = limit > 0 ? (value / limit) * 100 : 0;
  const zone: Zone = pct >= dangerAt ? "danger" : pct >= warnAt ? "warn" : "safe";
  const money = (n: number) => `${currency}${Math.round(n).toLocaleString("en-US")}`;

  const spring = { stiffness: 300, damping: 34 - bounce * 0.2 };
  const pos = useSpring(pct / 100, { stiffness: 700, damping: 44 - bounce * 0.2 });
  const figure = useSpring(value, spring);
  useEffect(() => {
    if (reduce) {
      pos.jump(pct / 100);
      figure.jump(value);
    } else {
      pos.set(pct / 100);
      figure.set(value);
    }
  }, [pct, value, reduce, pos, figure]);
  const posPct = useTransform(pos, (v) => `${v * 100}%`);
  const currencyRef = useRef(currency);
  currencyRef.current = currency;
  const figureText = useTransform(figure, (n) => `${currencyRef.current}${Math.max(0, Math.round(n)).toLocaleString("en-US")}`);

  // A small shake each time the value crosses into the red.
  const shake = useAnimationControls();
  const lastZone = useRef(zone);
  useEffect(() => {
    if (zone === "danger" && lastZone.current !== "danger" && !reduce) void shake.start({ x: [0, -4, 4, -3, 2, 0], transition: { duration: 0.4 } });
    lastZone.current = zone;
  }, [zone, reduce, shake]);

  const [held, setHeld] = useState(false);
  const track = useRef<HTMLDivElement>(null);
  const set = (n: number) => {
    const next = Math.min(limit, Math.max(0, Math.round(n / step) * step));
    if (next === live.current.value) return;
    live.current.value = next;
    setInner(next);
    live.current.onChange?.(next);
  };
  const fromPointer = (clientX: number) => {
    const el = track.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    let t = (clientX - r.left) / r.width;
    if (getComputedStyle(el).direction === "rtl") t = 1 - t;
    set(Math.min(1, Math.max(0, t)) * limit);
  };
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (disabled || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.querySelector<HTMLElement>('[role="slider"]')?.focus({ preventScroll: true });
    setHeld(true);
    fromPointer(e.clientX);
    e.preventDefault();
  };
  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const big = Math.max(step, limit / 10);
    const moves: Record<string, number> = { ArrowUp: step, ArrowDown: -step, ArrowRight: rtl ? -step : step, ArrowLeft: rtl ? step : -step, PageUp: big, PageDown: -big };
    if (e.key in moves) set(live.current.value + moves[e.key]);
    else if (e.key === "Home") set(0);
    else if (e.key === "End") set(limit);
    else return;
    e.preventDefault();
  };

  return (
    <div className={cn("flex w-full max-w-xs flex-col gap-3 select-none", disabled && "opacity-60", className)}>
      <div className="flex items-end justify-between gap-3">
        <motion.span dir="ltr" className="text-3xl font-semibold tracking-tight tabular-nums">
          {figureText}
        </motion.span>
        <span dir="ltr" className="pb-1 text-xs text-muted-foreground tabular-nums">
          of {money(limit)}
        </span>
      </div>
      <div
        ref={track}
        className={cn("relative h-10 touch-none", !disabled && "cursor-pointer")}
        onPointerDown={onPointerDown}
        onPointerMove={(e) => held && fromPointer(e.clientX)}
        onPointerUp={() => setHeld(false)}
        onPointerCancel={() => setHeld(false)}
      >
        <div className="absolute inset-x-0 top-1/2 h-2.5 -translate-y-1/2 overflow-hidden rounded-full bg-muted">
          <motion.div className={cn("h-full rounded-full transition-colors duration-300", ZONE_FILL[zone])} style={{ width: posPct }} />
        </div>
        {[warnAt, dangerAt].map((at) => (
          <span
            key={at}
            aria-hidden
            className={cn("absolute top-1/2 h-4 w-0.5 -translate-y-1/2 rounded-full transition-colors duration-300", pct >= at ? "bg-card/80" : "bg-muted-foreground/30")}
            style={{ insetInlineStart: `${at}%`, marginInlineStart: -1 }}
          />
        ))}
        <motion.div className="absolute top-1/2 -mt-5 flex size-10 items-center justify-center" style={{ insetInlineStart: posPct, marginInlineStart: -20 }}>
          <motion.div
            role="slider"
            tabIndex={disabled ? -1 : 0}
            aria-label={label}
            aria-valuemin={0}
            aria-valuemax={limit}
            aria-valuenow={value}
            aria-valuetext={`${money(value)}, ${ZONE_TEXT[zone].toLowerCase()}`}
            aria-disabled={disabled || undefined}
            onKeyDown={onKeyDown}
            animate={shake}
            className="flex size-10 items-center justify-center rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <motion.span
              className={cn("size-6 rounded-full border-[3px] bg-card shadow-raised transition-colors duration-300", zone === "safe" ? "border-success" : zone === "warn" ? "border-warning" : "border-destructive")}
              animate={{ scale: held ? 1.15 : 1 }}
              transition={{ type: "spring", stiffness: 600, damping: 22 }}
            />
          </motion.div>
        </motion.div>
      </div>
      <div className="relative h-5 overflow-hidden text-sm" aria-live="polite">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.p
            key={zone}
            initial={{ y: 14, opacity: 0, filter: "blur(4px)" }}
            animate={{ y: 0, opacity: 1, filter: "blur(0px)" }}
            exit={{ y: -14, opacity: 0, filter: "blur(4px)" }}
            transition={{ type: "spring", stiffness: 420, damping: 30 }}
            className={cn("font-medium", ZONE_TEXT_CLASS[zone])}
          >
            {ZONE_TEXT[zone]}
          </motion.p>
        </AnimatePresence>
      </div>
    </div>
  );
}

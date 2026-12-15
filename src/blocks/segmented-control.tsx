// Segmented control: a row of mutually exclusive options (a list filter, a
// date range, a view switch) with one raised pill that springs to the chosen
// option. Options can carry an icon and a count; the count badge re-tints as
// the pill arrives. Pressing squeezes the option slightly. It is a
// role="radiogroup" with a roving tab stop: Tab enters on the selected option,
// arrows move and select (mirrored in RTL by the browser's own order), Home and
// End jump to the ends. With `stretch` the options share the full width, which
// is what you want on phones.

import { useId, useRef, useState, type ReactNode } from "react";
import { motion } from "motion/react";

import { cn } from "@/lib/cn";

export type SegmentItem<T extends string = string> = { value: T; label: string; icon?: ReactNode; count?: number; disabled?: boolean };

export type SegmentedControlProps<T extends string = string> = {
  items?: SegmentItem<T>[];
  value?: T;
  defaultValue?: T;
  onValueChange?: (value: T) => void;
  ariaLabel?: string;
  size?: "sm" | "md";
  /** Options share the full width. */
  stretch?: boolean;
  /** Overshoot as the pill lands, 0–100. */
  bounce?: number;
  /** Corner radius of the track in px. */
  corner?: number;
  className?: string;
};

const DEFAULT_ITEMS: SegmentItem[] = [
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "quarter", label: "Quarter" },
];

export function SegmentedControl<T extends string = string>({
  items = DEFAULT_ITEMS as SegmentItem<T>[],
  value: controlled,
  defaultValue,
  onValueChange,
  ariaLabel = "View",
  size = "md",
  stretch = false,
  bounce = 25,
  corner = 10,
  className,
}: SegmentedControlProps<T>) {
  const [inner, setInner] = useState<T | undefined>(defaultValue ?? items[0]?.value);
  const value = controlled ?? inner;
  const uid = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const select = (v: T) => {
    setInner(v);
    onValueChange?.(v);
  };
  const enabled = items.map((it, i) => (it.disabled ? -1 : i)).filter((i) => i >= 0);
  const move = (from: number, delta: number) => {
    const pos = enabled.indexOf(from);
    const next = enabled[(pos + delta + enabled.length) % enabled.length];
    refs.current[next]?.focus();
    select(items[next].value);
  };

  const spring = { type: "spring" as const, stiffness: 500, damping: 38 - bounce * 0.22, mass: 0.9 };
  const inset = 3;
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      style={{ borderRadius: corner, padding: inset }}
      className={cn("relative inline-flex max-w-full items-stretch gap-0.5 overflow-x-auto bg-muted [scrollbar-width:none]", stretch && "flex w-full", className)}
    >
      {items.map((item, i) => {
        const selected = item.value === value;
        return (
          <motion.button
            key={item.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={item.disabled}
            tabIndex={selected || (value === undefined && i === 0) ? 0 : -1}
            onClick={() => select(item.value)}
            onKeyDown={(e) => {
              const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
              const fwd = rtl ? "ArrowLeft" : "ArrowRight";
              const back = rtl ? "ArrowRight" : "ArrowLeft";
              if (e.key === fwd || e.key === "ArrowDown") move(i, 1);
              else if (e.key === back || e.key === "ArrowUp") move(i, -1);
              else if (e.key === "Home") move(enabled[0], 0);
              else if (e.key === "End") move(enabled[enabled.length - 1], 0);
              else return;
              e.preventDefault();
            }}
            whileTap={{ scale: 0.96 }}
            style={{ borderRadius: corner - inset }}
            className={cn(
              "relative inline-flex shrink-0 select-none items-center justify-center gap-1.5 whitespace-nowrap font-medium outline-none transition-colors duration-200 disabled:opacity-40",
              "focus-visible:ring-[3px] focus-visible:ring-ring/50",
              size === "sm" ? "h-8 px-2.5 text-xs [&_svg]:size-3.5" : "h-10 px-3.5 text-sm [&_svg]:size-4",
              stretch && "min-w-0 flex-1 basis-0",
              selected ? "text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {selected && (
              <motion.span
                layoutId={`${uid}-pill`}
                aria-hidden
                transition={spring}
                style={{ borderRadius: corner - inset }}
                className="absolute inset-0 bg-card shadow-[0_1px_2px_oklch(0_0_0/0.08),0_2px_8px_-2px_oklch(0_0_0/0.12)] ring-1 ring-border/70"
              />
            )}
            {item.icon && <span className={cn("relative inline-flex transition-colors", selected && "text-primary")}>{item.icon}</span>}
            <span className="relative truncate">{item.label}</span>
            {item.count !== undefined && (
              <span
                dir="ltr"
                className={cn(
                  "relative min-w-5 rounded-full px-1.5 text-center text-[11px] leading-[18px] tabular-nums transition-colors duration-200",
                  selected ? "bg-primary/12 text-primary" : "bg-foreground/[0.06] text-muted-foreground",
                )}
              >
                {item.count.toLocaleString("en-US")}
              </span>
            )}
          </motion.button>
        );
      })}
    </div>
  );
}

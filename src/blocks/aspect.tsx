// Aspect: choose a crop ratio for a photo. The frame springs from one shape to
// the next (its width and height animate together so the area feels constant),
// the picture stays centred underneath, and a rule-of-thirds grid shows while
// it is changing shape, then fades. Each chip draws its own little ratio. The
// photo is drawn with CSS gradients on theme colours, so nothing is loaded.
// Accessibility: the chips are a role="radiogroup" with roving tabindex; ← →
// (mirrored in RTL), Home and End choose. The frame announces its ratio.

import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { motion } from "motion/react";

import { cn } from "@/lib/cn";

export type AspectOption = { label: string; w: number; h: number };

export type AspectProps = {
  options?: AspectOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (label: string) => void;
  /** Longest side of the frame in px. */
  size?: number;
  /** How lively the frame reshapes, 0 (none) to 100. */
  bounce?: number;
  /** Show the rule-of-thirds grid while reshaping. */
  grid?: boolean;
  /** Corner radius of the frame in px. */
  corner?: number;
  className?: string;
};

export const ASPECTS: AspectOption[] = [
  { label: "1:1", w: 1, h: 1 },
  { label: "4:5", w: 4, h: 5 },
  { label: "3:2", w: 3, h: 2 },
  { label: "16:9", w: 16, h: 9 },
  { label: "9:16", w: 9, h: 16 },
];

function frameSize(o: AspectOption, size: number) {
  // Keep roughly the same area, capped by the longest side.
  const area = size * size * 0.62;
  let w = Math.sqrt(area * (o.w / o.h));
  let h = w * (o.h / o.w);
  const k = Math.min(1, size / Math.max(w, h));
  w *= k;
  h *= k;
  return { w: Math.round(w), h: Math.round(h) };
}

export function Aspect({
  options = ASPECTS,
  value: controlled,
  defaultValue,
  onChange,
  size = 168,
  bounce = 30,
  grid = true,
  corner = 14,
  className,
}: AspectProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [inner, setInner] = useState(defaultValue ?? options[0]?.label);
  const value = controlled ?? inner;
  const index = Math.max(0, options.findIndex((o) => o.label === value));
  const current = options[index];
  const { w, h } = frameSize(current, size);
  const chips = useRef<(HTMLButtonElement | null)[]>([]);
  const [reshaping, setReshaping] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const choose = (i: number) => {
    const o = options[i];
    if (!o) return;
    setInner(o.label);
    onChange?.(o.label);
    setReshaping(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setReshaping(false), 650);
  };

  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const last = options.length - 1;
    let n = -1;
    if (e.key === (rtl ? "ArrowLeft" : "ArrowRight")) n = index === last ? 0 : index + 1;
    else if (e.key === (rtl ? "ArrowRight" : "ArrowLeft")) n = index === 0 ? last : index - 1;
    else if (e.key === "Home") n = 0;
    else if (e.key === "End") n = last;
    if (n < 0) return;
    e.preventDefault();
    choose(n);
    chips.current[n]?.focus();
  };

  const spring = { type: "spring", stiffness: 300, damping: 30 - bounce * 0.18 } as const;

  return (
    <div className={cn("flex flex-col items-center gap-3", className)}>
      <div className="flex items-center justify-center" style={{ width: size, height: size }}>
        <motion.div
          role="img"
          aria-label={`Photo cropped to ${current.label}`}
          initial={false}
          animate={{ width: w, height: h }}
          transition={spring}
          style={{ borderRadius: corner }}
          className="relative overflow-hidden shadow-raised ring-1 ring-border"
        >
          {/* A drawn landscape, centred so the crop eats into the edges. */}
          <div
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
            style={{
              width: size * 1.1,
              height: size * 1.1,
              background: `radial-gradient(circle at 68% 34%, var(--chart-3) 0 9%, transparent 10%),
                linear-gradient(to bottom, color-mix(in oklch, var(--chart-1) 55%, var(--card)) 0%, color-mix(in oklch, var(--chart-4) 35%, var(--card)) 58%, transparent 58%),
                radial-gradient(ellipse 70% 40% at 20% 78%, var(--chart-2) 0 60%, transparent 61%),
                radial-gradient(ellipse 80% 45% at 85% 88%, color-mix(in oklch, var(--chart-2) 70%, var(--foreground)) 0 60%, transparent 61%),
                color-mix(in oklch, var(--chart-2) 60%, var(--card))`,
            }}
          />
          {grid && (
            <motion.div aria-hidden className="absolute inset-0" initial={false} animate={{ opacity: reshaping ? 1 : 0 }} transition={{ duration: 0.25 }}>
              {[1, 2].map((k) => (
                <span key={`v${k}`} className="absolute inset-y-0 w-px bg-card/70" style={{ left: `${(k * 100) / 3}%` }} />
              ))}
              {[1, 2].map((k) => (
                <span key={`h${k}`} className="absolute inset-x-0 h-px bg-card/70" style={{ top: `${(k * 100) / 3}%` }} />
              ))}
            </motion.div>
          )}
          <span className="absolute end-2 bottom-2 rounded-full bg-foreground/55 px-2 py-0.5 text-[11px] font-semibold text-background tabular-nums backdrop-blur-sm" dir="ltr">
            {current.label}
          </span>
        </motion.div>
      </div>

      <div role="radiogroup" aria-label="Aspect ratio" onKeyDown={onKey} className="relative flex gap-1 rounded-full border bg-muted/60 p-1">
        {options.map((o, i) => {
          const on = i === index;
          const r = Math.max(o.w, o.h);
          return (
            <button
              key={o.label}
              ref={(el) => {
                chips.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={o.label}
              tabIndex={on ? 0 : -1}
              onClick={() => choose(i)}
              className="relative flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-full px-2.5 text-xs font-medium focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              {on && <motion.span layoutId={`${uid}-chip`} transition={{ type: "spring", stiffness: 500, damping: 36 }} className="absolute inset-0 rounded-full bg-card shadow-card ring-1 ring-border" />}
              <span
                aria-hidden
                className={cn("relative rounded-[3px] border-[1.5px] transition-colors", on ? "border-primary" : "border-muted-foreground/60")}
                style={{ width: (12 * o.w) / r + 2, height: (12 * o.h) / r + 2 }}
              />
              <span dir="ltr" className={cn("relative tabular-nums transition-colors", on ? "text-foreground" : "text-muted-foreground")}>
                {o.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

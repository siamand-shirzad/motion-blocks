// Palette: a row of colour swatches for tagging a project or calendar. Press a
// swatch and it squishes, the selection ring springs over to it (shared
// layout), and the preview above floods with the new colour from the side the
// swatch sits on, as a circle growing out of that point. Colours are theme
// tokens (chart-1 to chart-5 and friends), so the palette follows the app theme.
// Accessibility: a role="radiogroup" of role="radio" swatches named by colour,
// roving tabindex, ← → (mirrored in RTL) Home End choose.

import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { motion } from "motion/react";
import { Check } from "lucide-react";

import { cn } from "@/lib/cn";

export type Swatch = { name: string; color: string };

export type PaletteProps = {
  swatches?: Swatch[];
  value?: string;
  defaultValue?: string;
  onChange?: (name: string) => void;
  label?: string;
  /** Diameter of a swatch in px (the touch target is at least 40px). */
  swatchSize?: number;
  shape?: "circle" | "squircle";
  /** How lively the ring lands, 0 (none) to 100. */
  bounce?: number;
  /** Content of the preview card; it is tinted with the chosen colour. */
  preview?: (swatch: Swatch) => ReactNode;
  className?: string;
};

export const SWATCHES: Swatch[] = [
  { name: "Blue", color: "var(--chart-1)" },
  { name: "Teal", color: "var(--chart-2)" },
  { name: "Amber", color: "var(--chart-3)" },
  { name: "Pink", color: "var(--chart-4)" },
  { name: "Red", color: "var(--chart-5)" },
  { name: "Green", color: "var(--success)" },
];

type Flood = { id: number; color: string; x: number; y: number };

export function Palette({
  swatches = SWATCHES,
  value: controlled,
  defaultValue,
  onChange,
  label = "Colour",
  swatchSize = 28,
  shape = "circle",
  bounce = 40,
  preview,
  className,
}: PaletteProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [inner, setInner] = useState(defaultValue ?? swatches[0]?.name);
  const value = controlled ?? inner;
  const index = Math.max(0, swatches.findIndex((s) => s.name === value));
  const current = swatches[index];
  const card = useRef<HTMLDivElement>(null);
  const btns = useRef<(HTMLButtonElement | null)[]>([]);
  const [floods, setFloods] = useState<Flood[]>([{ id: 0, color: current.color, x: 50, y: 50 }]);
  const nextId = useRef(1);

  // Follow outside value changes without a flood origin.
  useEffect(() => {
    setFloods((f) => (f[f.length - 1]?.color === current.color ? f : [...f.slice(-1), { id: nextId.current++, color: current.color, x: 50, y: 100 }]));
  }, [current.color]);

  const choose = (i: number) => {
    const s = swatches[i];
    if (!s) return;
    const b = btns.current[i]?.getBoundingClientRect();
    const c = card.current?.getBoundingClientRect();
    if (b && c && s.name !== value) {
      const x = ((b.left + b.width / 2 - c.left) / c.width) * 100;
      const y = ((b.top + b.height / 2 - c.top) / c.height) * 100;
      setFloods((f) => [...f.slice(-1), { id: nextId.current++, color: s.color, x, y }]);
    }
    setInner(s.name);
    onChange?.(s.name);
  };

  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const last = swatches.length - 1;
    let n = -1;
    if (e.key === (rtl ? "ArrowLeft" : "ArrowRight") || e.key === "ArrowDown") n = index === last ? 0 : index + 1;
    else if (e.key === (rtl ? "ArrowRight" : "ArrowLeft") || e.key === "ArrowUp") n = index === 0 ? last : index - 1;
    else if (e.key === "Home") n = 0;
    else if (e.key === "End") n = last;
    if (n < 0) return;
    e.preventDefault();
    choose(n);
    btns.current[n]?.focus();
  };

  const radius = shape === "circle" ? 999 : swatchSize * 0.32;
  const ring = { type: "spring", stiffness: 520, damping: 34 - bounce * 0.2 } as const;

  return (
    <div className={cn("flex w-72 max-w-full flex-col gap-3", className)}>
      <div ref={card} className="relative overflow-hidden rounded-2xl border bg-card shadow-card">
        {floods.map((f, i) => (
          <motion.div
            key={f.id}
            aria-hidden
            className="absolute inset-0"
            style={{ background: `color-mix(in oklch, ${f.color} 20%, var(--card))` }}
            initial={i === 0 && f.id === 0 ? false : { clipPath: `circle(0% at ${f.x}% ${f.y}%)` }}
            animate={{ clipPath: `circle(150% at ${f.x}% ${f.y}%)` }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          />
        ))}
        <div className="relative">{preview ? preview(current) : <DefaultPreview swatch={current} />}</div>
      </div>

      <div role="radiogroup" aria-label={label} onKeyDown={onKey} className="flex flex-wrap items-center justify-center gap-0.5">
        {swatches.map((s, i) => {
          const on = i === index;
          return (
            <motion.button
              key={s.name}
              ref={(el) => {
                btns.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={s.name}
              tabIndex={on ? 0 : -1}
              onClick={() => choose(i)}
              whileTap={{ scale: 0.82 }}
              transition={{ type: "spring", stiffness: 600, damping: 18 }}
              className="relative flex size-10 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              {on && (
                <motion.span
                  layoutId={`${uid}-ring`}
                  transition={ring}
                  className="absolute border-2"
                  style={{ inset: Math.max(0, (40 - swatchSize) / 2 - 4), borderRadius: radius, borderColor: s.color }}
                />
              )}
              <span
                className="relative flex items-center justify-center shadow-card"
                style={{ width: swatchSize, height: swatchSize, borderRadius: radius, background: s.color }}
              >
                <motion.span initial={false} animate={{ scale: on ? 1 : 0, opacity: on ? 1 : 0 }} transition={ring} className="text-background">
                  <Check className="size-3.5" strokeWidth={3} />
                </motion.span>
              </span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

function DefaultPreview({ swatch }: { swatch: Swatch }) {
  return (
    <div className="flex items-center gap-3 p-4">
      <span className="size-9 shrink-0 rounded-xl shadow-card transition-colors duration-500" style={{ background: swatch.color }} />
      <span className="flex flex-col leading-tight">
        <span className="text-sm font-semibold">Untitled project</span>
        <span className="text-xs text-muted-foreground">{swatch.name}</span>
      </span>
    </div>
  );
}

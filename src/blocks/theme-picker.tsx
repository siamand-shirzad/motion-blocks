// Theme picker: a row of palette cards above a small live app. Choose a palette
// and the mini app beside it re-skins instantly (and with a soft colour fade) by
// swapping CSS variables on the preview's root element only, so the rest of the
// page is untouched. Every card previews its own palette with the same scoped
// variables, so what you see on the card is what you get. A light / dark switch
// re-derives the neutrals as well as the accent.
//
// Palettes are generated from a hue and a chroma, so adding one is a single line.
// The pattern to copy into your app: put the variables on a wrapper element (or
// :root), persist the chosen id, and let your Tailwind tokens read them.
//
// Accessibility: the cards are a radio group with arrow-key navigation and a
// visible focus ring; the selected card has a check, not just a colour change.

import { useRef, useState, type CSSProperties } from "react";
import { motion } from "motion/react";
import { Bell, Check, Moon, Search, Sun } from "lucide-react";

import { cn } from "@/lib/cn";

export type Palette = { id: string; name: string; hue: number; /** 0 to ~0.25. */ chroma: number };

export const PALETTES: Palette[] = [
  { id: "indigo", name: "Indigo", hue: 268, chroma: 0.2 },
  { id: "emerald", name: "Emerald", hue: 160, chroma: 0.15 },
  { id: "rose", name: "Rose", hue: 12, chroma: 0.2 },
  { id: "amber", name: "Amber", hue: 65, chroma: 0.16 },
  { id: "violet", name: "Violet", hue: 305, chroma: 0.2 },
  { id: "slate", name: "Slate", hue: 255, chroma: 0.035 },
];

/** CSS variables for one palette in light or dark. */
export function paletteVars(p: Palette, dark: boolean): CSSProperties {
  const { hue: h, chroma: c } = p;
  const neutral = Math.min(c, 0.02);
  const v: Record<string, string> = dark
    ? {
        "--background": `oklch(0.17 ${neutral} ${h})`,
        "--foreground": `oklch(0.96 0.005 ${h})`,
        "--card": `oklch(0.22 ${neutral} ${h})`,
        "--muted": `oklch(0.27 ${neutral} ${h})`,
        "--muted-foreground": `oklch(0.72 0.02 ${h})`,
        "--border": `oklch(0.32 ${neutral} ${h})`,
        "--input": `oklch(0.36 ${neutral} ${h})`,
        "--primary": `oklch(0.7 ${c} ${h})`,
        "--primary-foreground": `oklch(0.18 0.03 ${h})`,
        "--accent": `oklch(0.3 ${c * 0.3} ${h})`,
        "--accent-foreground": `oklch(0.92 ${c * 0.2} ${h})`,
        "--ring": `oklch(0.72 ${c * 0.8} ${h})`,
      }
    : {
        "--background": `oklch(0.985 ${neutral * 0.3} ${h})`,
        "--foreground": `oklch(0.22 0.02 ${h})`,
        "--card": `oklch(1 0 0)`,
        "--muted": `oklch(0.955 ${neutral * 0.4} ${h})`,
        "--muted-foreground": `oklch(0.5 0.02 ${h})`,
        "--border": `oklch(0.91 ${neutral * 0.4} ${h})`,
        "--input": `oklch(0.88 ${neutral * 0.5} ${h})`,
        "--primary": `oklch(0.55 ${c} ${h})`,
        "--primary-foreground": `oklch(0.99 0 0)`,
        "--accent": `oklch(0.94 ${c * 0.15} ${h})`,
        "--accent-foreground": `oklch(0.3 ${c * 0.4} ${h})`,
        "--ring": `oklch(0.6 ${c * 0.9} ${h})`,
      };
  v["--chart-1"] = v["--primary"];
  v["--chart-2"] = `oklch(${dark ? 0.72 : 0.68} ${c * 0.8} ${(h + 40) % 360})`;
  v["--chart-3"] = `oklch(${dark ? 0.76 : 0.74} ${c * 0.7} ${(h + 85) % 360})`;
  return v as CSSProperties;
}

export type ThemePickerProps = {
  palettes?: Palette[];
  value?: string;
  defaultValue?: string;
  onChange?: (id: string) => void;
  /** Start in dark mode. */
  dark?: boolean;
  /** Show the light / dark switch. */
  modeToggle?: boolean;
  /** Corner radius of the mini app's controls, in px. */
  radius?: number;
  className?: string;
};

function MiniApp({ radius }: { radius: number }) {
  const [on, setOn] = useState(true);
  return (
    <div className="flex h-56 overflow-hidden rounded-xl border bg-background text-foreground" style={{ ["--r" as string]: `${radius}px` }}>
      <aside className="flex w-12 shrink-0 flex-col items-center gap-2 border-e bg-card py-3">
        <span className="size-7 bg-primary" style={{ borderRadius: radius }} />
        {[0, 1, 2].map((i) => (
          <span key={i} className={cn("size-7", i === 0 ? "bg-accent" : "bg-muted")} style={{ borderRadius: radius }} />
        ))}
      </aside>
      <div className="min-w-0 flex-1 space-y-2.5 p-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 flex-1 items-center gap-1.5 border bg-card px-2 text-xs text-muted-foreground" style={{ borderRadius: radius }}>
            <Search className="size-3.5" /> Search orders
          </div>
          <span className="flex size-8 items-center justify-center border bg-card" style={{ borderRadius: radius }}><Bell className="size-3.5" /></span>
        </div>
        <div className="border bg-card p-2.5" style={{ borderRadius: radius + 2 }}>
          <div className="flex items-baseline justify-between">
            <p className="text-xs text-muted-foreground">Revenue</p>
            <span className="bg-accent px-1.5 py-0.5 text-[10px] font-semibold text-accent-foreground" style={{ borderRadius: radius }}>+12.4%</span>
          </div>
          <p className="text-lg font-semibold tabular-nums">$48,290</p>
          <div className="mt-1.5 flex h-10 items-end gap-1">
            {[40, 62, 48, 80, 66, 92, 74].map((h, i) => (
              <span key={i} className="flex-1" style={{ height: `${h}%`, borderRadius: Math.min(radius, 6), background: `var(--chart-${(i % 3) + 1})`, opacity: i === 5 ? 1 : 0.7 }} />
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" className="h-8 bg-primary px-3 text-xs font-medium text-primary-foreground" style={{ borderRadius: radius }}>Create order</button>
          <button type="button" className="h-8 border bg-card px-3 text-xs font-medium" style={{ borderRadius: radius }}>Export</button>
          <button
            type="button"
            role="switch"
            aria-checked={on}
            aria-label="Demo switch"
            onClick={() => setOn((o) => !o)}
            className={cn("relative ms-auto h-5 w-9 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", on ? "bg-primary" : "bg-input")}
          >
            <motion.span layout transition={{ type: "spring", stiffness: 600, damping: 32 }} className={cn("absolute top-0.5 size-4 rounded-full bg-card shadow-card", on ? "end-0.5" : "start-0.5")} />
          </button>
        </div>
      </div>
    </div>
  );
}

export function ThemePicker({ palettes = PALETTES, value, defaultValue, onChange, dark: darkProp = false, modeToggle = true, radius = 10, className }: ThemePickerProps) {
  const [inner, setInner] = useState(defaultValue ?? palettes[0]?.id);
  const id = value ?? inner;
  const [dark, setDark] = useState(darkProp);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const current = palettes.find((p) => p.id === id) ?? palettes[0];
  const pick = (p: Palette) => {
    setInner(p.id);
    onChange?.(p.id);
  };

  return (
    <div className={cn("w-full space-y-3", className)}>
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Palette</h3>
        {modeToggle && (
          <button
            type="button"
            role="switch"
            aria-checked={dark}
            aria-label="Dark preview"
            onClick={() => setDark((d) => !d)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border bg-card px-3 text-xs font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            {dark ? <Moon className="size-3.5" /> : <Sun className="size-3.5" />}
            {dark ? "Dark" : "Light"}
          </button>
        )}
      </div>

      <div role="radiogroup" aria-label="Palette" className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {palettes.map((p, i) => {
          const on = p.id === current.id;
          return (
            <button
              key={p.id}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              onClick={() => pick(p)}
              onKeyDown={(e) => {
                const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
                if (!d) return;
                e.preventDefault();
                const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
                const n = (i + (rtl && (e.key === "ArrowRight" || e.key === "ArrowLeft") ? -d : d) + palettes.length) % palettes.length;
                pick(palettes[n]);
                refs.current[n]?.focus();
              }}
              style={paletteVars(p, dark)}
              className={cn(
                "relative flex flex-col gap-1.5 overflow-hidden rounded-xl border bg-card p-2 text-start transition-[transform,box-shadow,border-color] duration-150 hover:-translate-y-0.5 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/60",
                on ? "border-primary shadow-raised" : "hover:shadow-card",
              )}
            >
              <span className="flex h-9 items-end gap-0.5 rounded-md bg-background p-1">
                <span className="h-full w-1/3 rounded-sm bg-primary" />
                <span className="h-2/3 w-1/3 rounded-sm bg-accent" />
                <span className="h-1/3 w-1/3 rounded-sm bg-muted" />
              </span>
              <span className="flex items-center justify-between gap-1 px-0.5 text-xs font-medium text-foreground">
                {p.name}
                {on && (
                  <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 600, damping: 24 }} className="flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
                    <Check className="size-2.5" strokeWidth={3.5} />
                  </motion.span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      {/* The re-skinned root: variables live here only, nothing outside it changes. */}
      <div style={paletteVars(current, dark)} className="motion-safe:[&_*]:transition-[background-color,border-color,color,opacity] motion-safe:[&_*]:duration-300 rounded-2xl bg-background p-2">
        <MiniApp radius={radius} />
      </div>
    </div>
  );
}

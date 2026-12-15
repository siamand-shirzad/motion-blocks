// Dot cards: stat cards printed on a fine dot grid. Move the pointer over a
// card and a soft spotlight follows it: the dots under the pointer swell and
// take the card's accent colour, the card lifts a little, and the light
// fades out when the pointer leaves. Pointer position is written straight
// to CSS variables, so hovering never re-renders React. The effect is pure
// decoration; the cards are plain articles whose figures are ordinary text.
// Deltas and numbers stay left-to-right in RTL; the layout follows the page.

import { useRef, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { motion } from "motion/react";
import { TrendingDown, TrendingUp } from "lucide-react";

import { cn } from "@/lib/cn";

export type DotCardStat = {
  label: string;
  value: string;
  delta: string;
  /** Whether the change is good news (green) or bad (red). */
  good: boolean;
  /** Which way the figure moved. */
  up: boolean;
  /** Accent: a theme chart colour, 1–5. */
  tone?: 1 | 2 | 3 | 4 | 5;
};

export type DotCardsProps = {
  stats?: DotCardStat[];
  /** Distance between dots, px. */
  gap?: number;
  /** Spotlight radius, px. */
  spotlight?: number;
  /** How far a card lifts on hover, px. */
  lift?: number;
  className?: string;
};

const DEFAULT_STATS: DotCardStat[] = [
  { label: "Revenue", value: "$48.2k", delta: "+12.4%", good: true, up: true, tone: 1 },
  { label: "Active users", value: "3,812", delta: "+4.1%", good: true, up: true, tone: 2 },
  { label: "Churn", value: "1.9%", delta: "−0.3%", good: true, up: false, tone: 4 },
];

const TONES = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

function DotCard({ stat, gap, spotlight, lift }: { stat: DotCardStat; gap: number; spotlight: number; lift: number }) {
  const ref = useRef<HTMLElement>(null);
  const tone = TONES[(stat.tone ?? 1) - 1];
  const onMove = (e: ReactPointerEvent<HTMLElement>) => {
    const el = ref.current;
    if (!el) return;
    const b = el.getBoundingClientRect();
    el.style.setProperty("--mx", `${e.clientX - b.left}px`);
    el.style.setProperty("--my", `${e.clientY - b.top}px`);
  };
  const Arrow = stat.up ? TrendingUp : TrendingDown;
  const dots = (size: number, color: string) => `radial-gradient(circle, ${color} ${size}px, transparent ${size + 0.6}px)`;
  const mask = `radial-gradient(circle ${spotlight}px at var(--mx, 50%) var(--my, 50%), black 0%, transparent 100%)`;

  return (
    <motion.article
      ref={ref}
      onPointerMove={onMove}
      whileHover={{ y: -lift }}
      transition={{ type: "spring", stiffness: 400, damping: 26 }}
      className="group relative isolate flex min-w-0 flex-col overflow-hidden rounded-xl border bg-card p-3 shadow-card transition-shadow hover:shadow-raised"
      style={{ "--tone": tone } as CSSProperties}
    >
      {/* Resting dot grid. */}
      <span
        aria-hidden
        className="absolute inset-0 -z-10 opacity-70"
        style={{ backgroundImage: dots(0.8, "var(--muted-foreground)"), backgroundSize: `${gap}px ${gap}px`, backgroundPosition: "center", maskImage: "linear-gradient(to bottom, transparent, black 70%)" }}
      />
      {/* Spotlight: bigger, tinted dots revealed only around the pointer. */}
      <span
        aria-hidden
        className="absolute inset-0 -z-10 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{ backgroundImage: dots(1.7, "var(--tone)"), backgroundSize: `${gap}px ${gap}px`, backgroundPosition: "center", maskImage: mask, WebkitMaskImage: mask }}
      />
      <span
        aria-hidden
        className="absolute inset-0 -z-10 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{ background: `radial-gradient(circle ${spotlight * 0.8}px at var(--mx, 50%) var(--my, 50%), color-mix(in oklch, var(--tone) 14%, transparent), transparent)` }}
      />
      <p className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
        <span className="size-1.5 shrink-0 rounded-full" style={{ background: "var(--tone)" }} />
        <span className="truncate">{stat.label}</span>
      </p>
      <p dir="ltr" className="mt-4 text-start text-xl font-semibold tracking-tight tabular-nums">{stat.value}</p>
      <p className={cn("mt-1 inline-flex items-center gap-1 text-[11px] font-medium", stat.good ? "text-success" : "text-destructive")}>
        <Arrow className="size-3" aria-hidden />
        <span dir="ltr" className="tabular-nums">{stat.delta}</span>
        <span className="sr-only">{stat.up ? "up" : "down"}</span>
      </p>
    </motion.article>
  );
}

export function DotCards({ stats = DEFAULT_STATS, gap = 10, spotlight = 90, lift = 3, className }: DotCardsProps) {
  return (
    <div className={cn("grid w-[21rem] max-w-full gap-2", className)} style={{ gridTemplateColumns: `repeat(${Math.min(stats.length, 3)}, minmax(0, 1fr))` }}>
      {stats.map((s) => (
        <DotCard key={s.label} stat={s} gap={gap} spotlight={spotlight} lift={lift} />
      ))}
    </div>
  );
}

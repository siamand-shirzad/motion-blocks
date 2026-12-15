// Progressive blur: a media card whose lower edge melts into a graduated
// blur, built from stacked backdrop-filter layers that each cover a band and
// double in strength toward the bottom. Hover (or focus inside) the card and
// the blurred band rises on a spring to make room for the description and an
// action; leave and it settles back to just the title. The artwork is drawn
// with theme gradients and SVG, so nothing loads from the network. The
// action is a real button, so keyboard focus expands the card too.

import { useState } from "react";
import { motion } from "motion/react";
import { Play } from "lucide-react";

import { cn } from "@/lib/cn";

export type ProgressiveBlurProps = {
  title?: string;
  subtitle?: string;
  description?: string;
  action?: string;
  onAction?: () => void;
  /** Number of blur layers; more is smoother. */
  layers?: number;
  /** Blur of the strongest (bottom) layer, in px. */
  blur?: number;
  /** Height of the blurred band at rest, as % of the card. */
  rest?: number;
  className?: string;
};

export function ProgressiveBlur({
  title = "Northern Lights",
  subtitle = "Episode 4 · 38 min",
  description = "A night crew follows the aurora across Lofoten, chasing a forecast that keeps changing.",
  action = "Play episode",
  onAction,
  layers = 6,
  blur = 16,
  rest = 38,
  className,
}: ProgressiveBlurProps) {
  const [open, setOpen] = useState(false);
  const n = Math.max(2, Math.min(10, Math.round(layers)));
  const height = open ? Math.min(92, rest + 34) : rest;

  return (
    <div
      onPointerEnter={() => setOpen(true)}
      onPointerLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setOpen(false)}
      className={cn("relative isolate h-64 w-full overflow-hidden rounded-2xl border bg-card shadow-raised", className)}
    >
      {/* Artwork: sky gradient, aurora ribbons and a ridge line. */}
      <div aria-hidden className="absolute inset-0" style={{ background: "linear-gradient(180deg, color-mix(in oklch, var(--chart-1) 55%, var(--foreground)) 0%, var(--chart-1) 55%, var(--chart-2) 100%)" }} />
      <svg aria-hidden viewBox="0 0 320 256" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full">
        <path d="M-20 120 C 60 40, 120 150, 200 70 S 330 60, 350 30" fill="none" stroke="var(--chart-2)" strokeWidth="26" opacity="0.55" strokeLinecap="round" />
        <path d="M-20 150 C 70 90, 150 170, 230 110 S 320 90, 350 80" fill="none" stroke="var(--chart-4)" strokeWidth="14" opacity="0.45" strokeLinecap="round" />
        {Array.from({ length: 22 }, (_, i) => (
          <circle key={i} cx={(i * 73) % 320} cy={(i * 41) % 110} r={i % 3 === 0 ? 1.3 : 0.8} fill="var(--primary-foreground)" opacity="0.8" />
        ))}
        <path d="M0 200 L40 170 L70 185 L120 140 L160 175 L200 150 L250 185 L290 160 L320 175 L320 256 L0 256 Z" fill="var(--foreground)" opacity="0.85" />
      </svg>

      {/* The progressive blur: layer i covers the band from i/n down and blurs 2^i times more. */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0"
        initial={false}
        animate={{ height: `${height}%` }}
        transition={{ type: "spring", stiffness: 260, damping: 30 }}
      >
        {Array.from({ length: n }, (_, i) => {
          const amount = blur / 2 ** (n - 1 - i);
          const from = (i / n) * 100;
          const to = ((i + 1) / n) * 100;
          const mask = `linear-gradient(to bottom, transparent ${Math.max(0, from - 100 / n)}%, black ${from}%, black ${to}%, ${i === n - 1 ? "black" : "transparent"} ${Math.min(100, to + 100 / n)}%)`;
          return <div key={i} className="absolute inset-0" style={{ backdropFilter: `blur(${amount}px)`, WebkitBackdropFilter: `blur(${amount}px)`, maskImage: mask, WebkitMaskImage: mask }} />;
        })}
        <div className="absolute inset-0" style={{ background: "linear-gradient(to bottom, transparent, color-mix(in oklch, var(--foreground) 45%, transparent))" }} />
      </motion.div>

      <div className="absolute inset-x-0 bottom-0 p-4 text-start" style={{ color: "var(--primary-foreground)" }}>
        <p className="text-[11px] font-medium opacity-80">{subtitle}</p>
        <h3 className="text-lg font-semibold leading-tight">{title}</h3>
        <motion.div
          initial={false}
          animate={{ height: open ? "auto" : 0, opacity: open ? 1 : 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 32 }}
          className="overflow-hidden"
        >
          <p className="pt-1.5 text-xs leading-relaxed opacity-90">{description}</p>
          <button
            type="button"
            onClick={onAction}
            className="mt-3 inline-flex h-10 items-center gap-2 rounded-full bg-card px-4 text-sm font-semibold text-foreground shadow-card outline-none transition-transform active:scale-95 focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <Play className="size-4 fill-current" />
            {action}
          </button>
        </motion.div>
      </div>
    </div>
  );
}

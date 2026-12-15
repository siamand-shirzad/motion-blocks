// Image accordion: a row of picture strips. The strip under the pointer (or
// with keyboard focus) widens with a spring while its neighbours narrow, the
// scene inside drifts slightly as it is revealed, and a caption slides up.
// The pictures are drawn with SVG from the theme's chart colours, so they need
// no image files and follow light and dark themes. Each strip is a button;
// the open one is marked aria-expanded. The row follows text direction.

import { useId, useState } from "react";
import { AnimatePresence, motion } from "motion/react";

import { cn } from "@/lib/cn";

export type ImageAccordionItem = { id: string; title: string; caption: string; tone: string; shape?: "peaks" | "dunes" | "waves" | "hills" };

export type ImageAccordionProps = {
  items?: ImageAccordionItem[];
  defaultActive?: number;
  /** How many times wider the open strip is than a closed one. */
  expandRatio?: number;
  /** Corner radius in px. */
  corner?: number;
  /** Gap between strips in px. */
  gap?: number;
  height?: number;
  onSelect?: (id: string) => void;
  className?: string;
};

const DEFAULT_ITEMS: ImageAccordionItem[] = [
  { id: "fjord", title: "Lofoten", caption: "Norway · 14 photos", tone: "var(--chart-1)", shape: "peaks" },
  { id: "dune", title: "Erg Chebbi", caption: "Morocco · 22 photos", tone: "var(--chart-3)", shape: "dunes" },
  { id: "coast", title: "Big Sur", caption: "California · 9 photos", tone: "var(--chart-2)", shape: "waves" },
  { id: "meadow", title: "Dolomites", caption: "Italy · 31 photos", tone: "var(--chart-4)", shape: "hills" },
  { id: "canyon", title: "Zion", caption: "Utah · 17 photos", tone: "var(--chart-5)", shape: "peaks" },
];

const RIDGES: Record<NonNullable<ImageAccordionItem["shape"]>, string[]> = {
  peaks: ["M0 130 L40 70 L70 105 L110 45 L150 100 L200 60 L200 200 L0 200Z", "M0 160 L50 115 L90 145 L140 100 L200 140 L200 200 L0 200Z"],
  dunes: ["M0 130 Q50 90 100 125 T200 115 L200 200 L0 200Z", "M0 165 Q60 130 120 160 T200 150 L200 200 L0 200Z"],
  waves: ["M0 120 Q25 110 50 120 T100 120 T150 120 T200 120 L200 200 L0 200Z", "M0 150 Q25 140 50 150 T100 150 T150 150 T200 150 L200 200 L0 200Z"],
  hills: ["M0 120 Q60 80 110 115 Q160 140 200 100 L200 200 L0 200Z", "M0 155 Q70 120 130 150 Q170 165 200 140 L200 200 L0 200Z"],
};

function Scene({ tone, shape = "peaks", open }: { tone: string; shape?: NonNullable<ImageAccordionItem["shape"]>; open: boolean }) {
  const id = `ia${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const [far, near] = RIDGES[shape];
  return (
    <motion.svg
      aria-hidden
      viewBox="0 0 200 200"
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 size-full"
      initial={false}
      animate={{ scale: open ? 1 : 1.12 }}
      transition={{ type: "spring", bounce: 0, visualDuration: 0.6 }}
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: `color-mix(in oklch, ${tone} 35%, var(--card))` }} />
          <stop offset="1" style={{ stopColor: `color-mix(in oklch, ${tone} 12%, var(--card))` }} />
        </linearGradient>
      </defs>
      <rect width="200" height="200" fill={`url(#${id})`} />
      <circle cx="140" cy="55" r="18" style={{ fill: `color-mix(in oklch, ${tone} 25%, var(--card))` }} />
      <path d={far} style={{ fill: `color-mix(in oklch, ${tone} 55%, var(--card))` }} />
      <path d={near} style={{ fill: `color-mix(in oklch, ${tone} 85%, var(--foreground))` }} />
    </motion.svg>
  );
}

export function ImageAccordion({ items = DEFAULT_ITEMS, defaultActive = 1, expandRatio = 4, corner = 16, gap = 6, height = 200, onSelect, className }: ImageAccordionProps) {
  const [active, setActive] = useState(defaultActive);
  const spring = { type: "spring" as const, bounce: 0.18, visualDuration: 0.5 };

  return (
    <div className={cn("flex w-full", className)} style={{ gap, height }}>
      {items.map((item, i) => {
        const open = i === active;
        return (
          <motion.button
            key={item.id}
            type="button"
            aria-expanded={open}
            aria-label={`${item.title}, ${item.caption}`}
            onPointerEnter={() => setActive(i)}
            onFocus={() => setActive(i)}
            onClick={() => {
              setActive(i);
              onSelect?.(item.id);
            }}
            initial={false}
            animate={{ flexGrow: open ? expandRatio : 1 }}
            transition={spring}
            style={{ borderRadius: corner, flexBasis: 0 }}
            className="relative min-w-0 select-none overflow-hidden border text-start shadow-card focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <Scene tone={item.tone} shape={item.shape} open={open} />
            <AnimatePresence initial={false}>
              {open && (
                <motion.span
                  key="cap"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0, transition: { ...spring, delay: 0.12 } }}
                  exit={{ opacity: 0, y: 6, transition: { duration: 0.12 } }}
                  style={{ borderRadius: Math.max(6, corner - 6) }}
                  className="absolute inset-x-2 bottom-2 flex flex-col bg-card/85 px-3 py-2 shadow-card backdrop-blur-md"
                >
                  <span className="truncate text-sm font-semibold">{item.title}</span>
                  <span className="truncate text-xs text-muted-foreground">{item.caption}</span>
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>
        );
      })}
    </div>
  );
}

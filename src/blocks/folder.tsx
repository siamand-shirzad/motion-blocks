// Folder: a folder that opens when you hover it. The front flap tips forward
// in 3D and the papers inside rise and fan out so you can see what is there;
// move away and everything tucks back in. Focusing the folder opens it too, and
// pressing it (or tapping on touch) keeps it open, reported with aria-expanded.
// The fan of papers mirrors in RTL.

import { useLayoutEffect, useRef, useState } from "react";
import { motion } from "motion/react";

import { cn } from "@/lib/cn";

export type FolderPaper = { id: string; title: string; tone?: 1 | 2 | 3 | 4 | 5 };

export type FolderProps = {
  name?: string;
  detail?: string;
  papers?: FolderPaper[];
  /** How far the front flap tips open, in degrees. */
  tilt?: number;
  /** How far papers rise when open, in px. */
  spread?: number;
  /** How many papers peek out (up to the number given). */
  count?: number;
  className?: string;
};

const DEFAULT_PAPERS: FolderPaper[] = [
  { id: "1", title: "Invoice #1042", tone: 1 },
  { id: "2", title: "Invoice #1043", tone: 2 },
  { id: "3", title: "Receipt — Oct", tone: 4 },
  { id: "4", title: "Summary.xlsx", tone: 3 },
];

export function Folder({ name = "Q4 Invoices", detail = "12 files · 4.2 MB", papers = DEFAULT_PAPERS, tilt = 32, spread = 26, count = 3, className }: FolderProps) {
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [pinned, setPinned] = useState(false);
  const root = useRef<HTMLButtonElement>(null);
  const [sign, setSign] = useState(1);
  useLayoutEffect(() => {
    if (root.current) setSign(getComputedStyle(root.current).direction === "rtl" ? -1 : 1);
  }, []);

  const open = hover || focus || pinned;
  const shown = papers.slice(0, Math.max(0, count));
  const spring = { type: "spring" as const, stiffness: 340, damping: 24 };

  return (
    <div className={cn("flex flex-col items-center gap-3", className)}>
      <button
        ref={root}
        type="button"
        aria-expanded={pinned}
        aria-label={`${name}, ${detail}. ${pinned ? "Close" : "Keep open"}`}
        onPointerEnter={(e) => e.pointerType === "mouse" && setHover(true)}
        onPointerLeave={(e) => e.pointerType === "mouse" && setHover(false)}
        onFocus={(e) => e.currentTarget.matches(":focus-visible") && setFocus(true)}
        onBlur={() => setFocus(false)}
        onClick={() => setPinned((p) => !p)}
        className="relative h-36 w-48 rounded-2xl focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        style={{ perspective: 600 }}
      >
        {/* Back of the folder, with its tab. */}
        <span
          className="absolute inset-x-2 bottom-2 top-5 rounded-xl rounded-ss-none"
          style={{ background: "color-mix(in oklch, var(--primary) 72%, var(--background))" }}
          aria-hidden
        >
          <span
            className="absolute -top-3 start-0 h-4 w-16 rounded-t-lg"
            style={{ background: "color-mix(in oklch, var(--primary) 72%, var(--background))" }}
          />
        </span>
        {/* Papers. */}
        {shown.map((paper, k) => {
          const c = k - (shown.length - 1) / 2;
          const tone = `var(--chart-${paper.tone ?? 1})`;
          return (
            <motion.span
              key={paper.id}
              aria-hidden
              initial={false}
              animate={{
                y: open ? -spread - Math.abs(c) * -4 : 0,
                x: open ? sign * c * 26 : sign * c * 4,
                rotate: open ? sign * c * 9 : sign * c * 1.5,
              }}
              transition={{ ...spring, delay: open ? k * 0.04 : 0 }}
              className="absolute bottom-6 start-1/2 -ms-14 flex h-24 w-28 flex-col gap-1 rounded-lg border bg-card p-2 shadow-card"
              style={{ zIndex: 1 + k }}
            >
              <span className="h-1.5 w-8 rounded-full" style={{ background: tone }} />
              <span className="truncate text-start text-[9px] font-semibold">{paper.title}</span>
              <span className="h-1 w-full rounded-full bg-muted" />
              <span className="h-1 w-4/5 rounded-full bg-muted" />
              <span className="h-1 w-3/5 rounded-full bg-muted" />
            </motion.span>
          );
        })}
        {/* Front flap. */}
        <motion.span
          aria-hidden
          initial={false}
          animate={{ rotateX: open ? -tilt : 0, y: open ? 4 : 0 }}
          transition={spring}
          className="absolute inset-x-2 bottom-2 z-10 flex h-[72%] flex-col justify-end rounded-xl p-3 text-start shadow-raised"
          style={{
            transformOrigin: "50% 100%",
            background: "linear-gradient(170deg, var(--primary), color-mix(in oklch, var(--primary) 82%, var(--foreground)))",
            color: "var(--primary-foreground)",
          }}
        >
          <span className="text-sm font-semibold leading-tight">{name}</span>
          <span className="text-[11px] opacity-80">{detail}</span>
        </motion.span>
      </button>
      <p className="text-xs text-muted-foreground">{pinned ? "Pinned open" : "Hover to peek · press to pin"}</p>
    </div>
  );
}

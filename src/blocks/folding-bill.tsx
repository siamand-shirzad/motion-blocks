// Folding bill: a restaurant bill folded in three like a paper slip. Drag the
// folded slip down and it unfolds panel by panel in 3D, each crease catching a
// shadow as it opens; let go past halfway and it springs fully open, otherwise
// it folds itself back up. Drag up to fold it again. The fold handle is a real
// button (aria-expanded), so Enter or Space opens and closes it, and the full
// bill is always in the DOM for screen readers.

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { animate, motion, useMotionValue, useTransform, type MotionValue, useReducedMotion } from "motion/react";
import { ChevronsDown, Receipt } from "lucide-react";

import { cn } from "@/lib/cn";

export type BillLine = { label: string; amount: number };

export type FoldingBillProps = {
  place?: string;
  table?: string;
  lines?: BillLine[];
  tipPercent?: number;
  currency?: string;
  /** Height of each folded panel, in px. */
  panelHeight?: number;
  /** How lively it springs open or shut, 0 to 100. */
  bounce?: number;
  /** Darkness of the crease shadows, 0 to 100. */
  shade?: number;
  defaultOpen?: boolean;
  className?: string;
};

const DEFAULT_LINES: BillLine[] = [
  { label: "Burrata & heirloom tomato", amount: 16 },
  { label: "Wild mushroom risotto", amount: 24 },
  { label: "Grilled sea bass", amount: 31 },
  { label: "Sparkling water ×2", amount: 9 },
];

const FOLDED = 179; // not 180, so the stacked panels never sit exactly coplanar and flicker

function Face({ children, back, className }: { children?: ReactNode; back?: boolean; className?: string }) {
  return (
    <div
      className={cn("absolute inset-0 overflow-hidden border bg-card [backface-visibility:hidden]", className)}
      style={back ? { transform: "rotateX(180deg)" } : undefined}
    >
      {children}
    </div>
  );
}

function Crease({ angle, shade, from }: { angle: MotionValue<number>; shade: number; from: "top" | "bottom" }) {
  const opacity = useTransform(angle, (a) => (Math.abs(a) / FOLDED) * (shade / 100));
  return (
    <motion.div
      aria-hidden
      className="pointer-events-none absolute inset-0"
      style={{ opacity, background: `linear-gradient(to ${from === "top" ? "bottom" : "top"}, oklch(0 0 0 / 0.55), oklch(0 0 0 / 0.05))` }}
    />
  );
}

export function FoldingBill({
  place = "Olive & Ash",
  table = "Table 12",
  lines = DEFAULT_LINES,
  tipPercent = 18,
  currency = "$",
  panelHeight = 64,
  bounce = 35,
  shade = 45,
  defaultOpen = false,
  className,
}: FoldingBillProps) {
  // Imperative animations ignore MotionConfig, so honour reduced motion here: jump instead of animating.
  const reduce = useReducedMotion();
  const motionOr = <T,>(o: T) => (reduce ? { type: false as const } : o);
  const progress = useMotionValue(defaultOpen ? 1 : 0);
  const [open, setOpen] = useState(defaultOpen);
  const a2 = useTransform(progress, (p) => FOLDED * (1 - p));
  const a3 = useTransform(progress, (p) => -FOLDED * (1 - p));
  const hintOpacity = useTransform(progress, [0, 0.3], [1, 0]);

  const subtotal = lines.reduce((s, l) => s + l.amount, 0);
  const tip = Math.round(subtotal * tipPercent) / 100;
  const money = (n: number) => `${currency}${n.toFixed(2)}`;

  const settle = (to: 0 | 1, velocity = 0) => {
    setOpen(to === 1);
    animate(progress, to, motionOr({ type: "spring", stiffness: 210, damping: 26 - bounce * 0.15, velocity }));
  };

  const drag = useRef<{ id: number; y: number; start: number; moved: boolean; last: { y: number; t: number } } | null>(null);
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    drag.current = { id: e.pointerId, y: e.clientY, start: progress.get(), moved: false, last: { y: e.clientY, t: e.timeStamp } };
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dy = e.clientY - d.y;
    if (!d.moved) {
      if (Math.abs(dy) < 6) return;
      d.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    const p = d.start + dy / (panelHeight * 2);
    // Rubber-band past either end.
    progress.set(p < 0 ? p * 0.2 : p > 1 ? 1 + (p - 1) * 0.2 : p);
    d.last = { y: e.clientY, t: e.timeStamp };
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d || !d.moved) return;
    const dt = Math.max(1, e.timeStamp - d.last.t);
    const v = (e.clientY - d.last.y) / dt; // px per ms
    const p = progress.get();
    settle(v > 0.5 ? 1 : v < -0.5 ? 0 : p > 0.5 ? 1 : 0, (v * 1000) / (panelHeight * 2));
  };

  useEffect(() => () => progress.stop(), [progress]);

  const row = "flex items-baseline justify-between gap-3 text-xs";
  return (
    <div className={cn("flex flex-col items-center", className)}>
      <div
        className="relative w-64 cursor-grab touch-none select-none active:cursor-grabbing"
        style={{ height: panelHeight * 3, perspective: 900 }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        {/* Panel 1: the header, always flat. */}
        <div className="relative" style={{ height: panelHeight, transformStyle: "preserve-3d" }}>
          <Face className="rounded-t-lg">
            <div className="flex h-full items-center gap-3 px-4">
              <span className="flex size-9 items-center justify-center rounded-full bg-accent text-accent-foreground"><Receipt className="size-4" aria-hidden /></span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{place}</p>
                <p className="text-[11px] text-muted-foreground">{table} · Server: Jordan</p>
              </div>
            </div>
          </Face>

          {/* Panel 2, hinged on panel 1's bottom edge. */}
          <motion.div className="absolute inset-x-0 top-full" style={{ height: panelHeight, rotateX: a2, transformOrigin: "top", transformStyle: "preserve-3d" }}>
            <Face>
              <div className="flex h-full flex-col justify-center gap-1 px-4">
                {lines.slice(0, Math.ceil(lines.length / 2)).map((l) => (
                  <div key={l.label} className={row}><span className="truncate">{l.label}</span><span dir="ltr" className="tabular-nums">{money(l.amount)}</span></div>
                ))}
              </div>
              <Crease angle={a2} shade={shade} from="top" />
            </Face>
            <Face back className="bg-muted" />

            {/* Panel 3, hinged on panel 2's bottom edge, folding the other way (a Z fold). */}
            <motion.div className="absolute inset-x-0 top-full" style={{ height: panelHeight, rotateX: a3, transformOrigin: "top", transformStyle: "preserve-3d" }}>
              <Face className="rounded-b-lg">
                <div className="flex h-full flex-col justify-center gap-1 px-4">
                  {lines.slice(Math.ceil(lines.length / 2)).map((l) => (
                    <div key={l.label} className={row}><span className="truncate">{l.label}</span><span dir="ltr" className="tabular-nums">{money(l.amount)}</span></div>
                  ))}
                  <div className={cn(row, "border-t border-dashed pt-1 text-muted-foreground")}><span>Tip {tipPercent}%</span><span dir="ltr" className="tabular-nums">{money(tip)}</span></div>
                  <div className={cn(row, "text-sm font-semibold")}><span>Total</span><span dir="ltr" className="tabular-nums">{money(subtotal + tip)}</span></div>
                </div>
                <Crease angle={a3} shade={shade} from="bottom" />
                {/* In a Z fold this face ends up on the outside, so it carries the cover until the bill opens. */}
                <motion.div aria-hidden style={{ opacity: hintOpacity }} className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1 bg-muted text-muted-foreground">
                  <span className="text-[11px] font-medium uppercase tracking-[0.18em]">{table}</span>
                  <span className="flex items-center gap-1 text-xs"><ChevronsDown className="size-3.5 motion-safe:animate-bounce" aria-hidden /> Pull to open your bill</span>
                </motion.div>
              </Face>
              <Face back className="rounded-b-lg bg-muted" />
            </motion.div>
          </motion.div>
        </div>
      </div>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => settle(open ? 0 : 1)}
        className="mt-2 inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        {open ? "Fold bill" : "Unfold bill"}
      </button>
    </div>
  );
}

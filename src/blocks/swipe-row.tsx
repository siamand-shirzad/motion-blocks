// Swipe row: a list row that slides sideways to reveal actions, like Mail on a
// phone. A short swipe opens the row and parks it on its actions; a long swipe
// past the arm point fires the first action straight away (the action strip
// stretches and its icon pops to say "let go now"). Past the actions the row
// resists like a rubber band. Vertical drags scroll the page instead (the
// gesture locks to one axis), and only one row in a list is open at a time.
// Actions are logical: `leading` sits at the inline start and is revealed by
// dragging toward the end, so the gesture mirrors in RTL.
// Keyboard: focus the row and press ArrowLeft/ArrowRight to open a side, Tab
// into the revealed buttons, Escape closes. A tap on an open row only closes it.

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { animate, motion, useMotionValue, useTransform, type MotionValue } from "motion/react";

import { cn } from "@/lib/cn";

export type SwipeAction = {
  id: string;
  label: string;
  icon: ReactNode;
  tone?: "primary" | "neutral" | "success" | "warning" | "danger";
  onAction?: () => void;
};

export type SwipeRowProps = {
  children?: ReactNode;
  leading?: SwipeAction[];
  trailing?: SwipeAction[];
  /** A long swipe fires the first action of that side. */
  fullSwipe?: boolean;
  /** Width of one action button in px. */
  actionWidth?: number;
  /** Spring overshoot when the row settles, 0–100. */
  bounce?: number;
  corner?: number;
  onPress?: () => void;
  label?: string;
  className?: string;
};

const TONE: Record<NonNullable<SwipeAction["tone"]>, string> = {
  primary: "bg-primary text-primary-foreground",
  neutral: "bg-muted-foreground text-background",
  success: "bg-success text-primary-foreground",
  warning: "bg-warning text-foreground",
  danger: "bg-destructive text-primary-foreground",
};

// One open row per page: opening a row closes the previous one.
let closeOpen: (() => void) | null = null;
const SLOP = 8;

/** Rubber band past `free` px. */
const resist = (x: number, free: number) => {
  const a = Math.abs(x);
  if (a <= free) return x;
  const over = a - free;
  return Math.sign(x) * (free + over / (1 + over / 180));
};

function Strip({ side, actions, x, width, armed, open, onPick }: { side: "left" | "right"; actions: SwipeAction[]; x: MotionValue<number>; width: number; armed: boolean; open: boolean; onPick: (a: SwipeAction) => void }) {
  // The strip grows with the drag so the first action can fill the gap on a long swipe.
  const reveal = useTransform(x, (v) => Math.max(0, side === "left" ? v : -v));
  return (
    <motion.div
      data-strip={side}
      aria-hidden={!open}
      inert={!open}
      style={{ width: reveal }}
      className={cn("absolute inset-y-0 flex overflow-hidden", side === "left" ? "left-0" : "right-0 flex-row-reverse")}
    >
      {actions.map((a, i) => (
        <motion.button
          key={a.id}
          type="button"
          tabIndex={open ? 0 : -1}
          onClick={() => onPick(a)}
          layout
          transition={{ type: "spring", stiffness: 500, damping: 40 }}
          style={{ minWidth: width, flexGrow: armed ? (i === 0 ? 1 : 0) : 1, flexBasis: armed && i === 0 ? "100%" : width }}
          className={cn(
            "flex shrink-0 flex-col items-center justify-center gap-1 text-[11px] font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/60",
            TONE[a.tone ?? "neutral"],
          )}
        >
          <motion.span animate={{ scale: armed && i === 0 ? 1.18 : 1 }} transition={{ type: "spring", stiffness: 600, damping: 18 }} className="[&_svg]:size-[18px]">
            {a.icon}
          </motion.span>
          {a.label}
        </motion.button>
      ))}
    </motion.div>
  );
}

export function SwipeRow({
  children,
  leading = [],
  trailing = [],
  fullSwipe = true,
  actionWidth = 76,
  bounce = 20,
  corner = 14,
  onPress,
  label,
  className,
}: SwipeRowProps) {
  const x = useMotionValue(0);
  const root = useRef<HTMLDivElement>(null);
  const [side, setSide] = useState<-1 | 0 | 1>(0); // physical: 1 = row moved right
  const [armed, setArmed] = useState<-1 | 0 | 1>(0);
  const [rtl, setRtl] = useState(false);
  useLayoutEffect(() => {
    if (root.current) setRtl(getComputedStyle(root.current).direction === "rtl");
  }, []);
  const drag = useRef<{ id: number; x: number; y: number; base: number; moving: boolean; dir: number } | null>(null);
  const dragged = useRef(false);

  const dirSign = () => (root.current && getComputedStyle(root.current).direction === "rtl" ? -1 : 1);
  // Physical side 1 (row moved right) shows the left strip: leading in LTR, trailing in RTL.
  const actionsFor = (phys: number) => ((phys > 0) === (dirSign() > 0) ? leading : trailing);
  const widthFor = (phys: number) => actionsFor(phys).length * actionWidth;
  const spring = { type: "spring" as const, stiffness: 420, damping: 36 - bounce * 0.22 };

  const settle = (next: -1 | 0 | 1) => {
    setSide(next);
    setArmed(0);
    animate(x, next * widthFor(next), spring);
  };

  useEffect(() => {
    if (!side) return;
    const close = () => settle(0);
    if (closeOpen && closeOpen !== close) closeOpen();
    closeOpen = close;
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) close();
    };
    document.addEventListener("pointerdown", outside);
    return () => {
      if (closeOpen === close) closeOpen = null;
      document.removeEventListener("pointerdown", outside);
    };
    // settle is stable enough for this listener's lifetime: it only reads props through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [side]);

  const armAt = () => Math.max(150, (root.current?.clientWidth ?? 300) * 0.55);
  const fire = (a: SwipeAction) => {
    settle(0);
    a.onAction?.();
  };

  const leftActions = () => actionsFor(1);
  const rightActions = () => actionsFor(-1);

  return (
    <div
      ref={root}
      style={{ borderRadius: corner }}
      className={cn("relative isolate select-none overflow-hidden bg-muted", className)}
      onKeyDown={(e) => {
        // Escape from a revealed action closes the row and returns focus to it.
        if (e.key === "Escape" && side) {
          settle(0);
          root.current?.querySelector<HTMLElement>("[data-swipe-surface]")?.focus();
        }
      }}
    >
      {/* Physical strips: the left one holds leading actions in LTR and trailing ones in RTL. */}
      <Strip side="left" actions={rtl ? trailing : leading} x={x} width={actionWidth} armed={armed === 1} open={side === 1} onPick={fire} />
      <Strip side="right" actions={rtl ? leading : trailing} x={x} width={actionWidth} armed={armed === -1} open={side === -1} onPick={fire} />
      <motion.div
        role="button"
        tabIndex={0}
        data-swipe-surface
        aria-label={label}
        aria-description={leading.length + trailing.length ? "Swipe or use arrow keys for actions" : undefined}
        style={{ x, borderRadius: corner, touchAction: "pan-y" }}
        className="relative z-10 cursor-grab bg-card outline-none active:cursor-grabbing focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50"
        onPointerDown={(e) => {
          if (!e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) return;
          dragged.current = false;
          drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, base: x.get(), moving: false, dir: 0 };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || d.id !== e.pointerId) return;
          const dx = e.clientX - d.x;
          const dy = e.clientY - d.y;
          if (!d.moving) {
            if (Math.abs(dy) > SLOP && Math.abs(dy) >= Math.abs(dx)) return void (drag.current = null);
            if (Math.abs(dx) < SLOP) return;
            d.moving = true;
            e.currentTarget.setPointerCapture(e.pointerId);
          }
          const raw = d.base + dx;
          const acts = raw > 0 ? leftActions() : rightActions();
          const free = acts.length * actionWidth;
          x.set(acts.length ? resist(raw, fullSwipe ? Math.max(free, armAt()) * 1.2 : free) : resist(raw, 0) * 0.4);
          setArmed(fullSwipe && acts.length > 0 && Math.abs(raw) >= armAt() ? (raw > 0 ? 1 : -1) : 0);
        }}
        onPointerUp={() => {
          const d = drag.current;
          drag.current = null;
          if (!d?.moving) return;
          dragged.current = true;
          const v = x.get();
          const acts = v > 0 ? leftActions() : rightActions();
          if (fullSwipe && acts.length && Math.abs(v) >= armAt()) {
            const first = acts[0];
            // A destructive action flies the row out (it is about to go); anything else springs back.
            if (first.tone === "danger") {
              animate(x, Math.sign(v) * (root.current?.clientWidth ?? 400), { duration: 0.18 }).then(() => {
                x.set(0);
                setSide(0);
                setArmed(0);
                first.onAction?.();
              });
            } else {
              settle(0);
              first.onAction?.();
            }
            return;
          }
          const w = widthFor(v > 0 ? 1 : -1);
          settle(acts.length && Math.abs(v) > w * 0.5 ? (v > 0 ? 1 : -1) : 0);
        }}
        onPointerCancel={() => {
          drag.current = null;
          settle(side);
        }}
        onClick={() => {
          if (dragged.current) return void (dragged.current = false);
          if (side) return settle(0);
          onPress?.();
        }}
        onKeyDown={(e) => {
          // Opening a side moves focus to its first action, so Tab and Enter work right away.
          const reveal = (s: -1 | 1) => {
            settle(s);
            requestAnimationFrame(() => root.current?.querySelector<HTMLElement>(`[data-strip="${s > 0 ? "left" : "right"}"] button`)?.focus({ preventScroll: true }));
          };
          if (e.key === "Escape" && side) settle(0);
          else if (e.key === "ArrowRight" && leftActions().length) (side === -1 ? settle(0) : reveal(1));
          else if (e.key === "ArrowLeft" && rightActions().length) (side === 1 ? settle(0) : reveal(-1));
          else if (e.key === "Enter" || e.key === " ") {
            if (side) settle(0);
            else onPress?.();
          } else return;
          e.preventDefault();
        }}
      >
        {children ?? (
          <div className="flex items-center gap-3 px-4 py-3">
            <span className="grid size-10 place-items-center rounded-full bg-primary/10 text-sm font-semibold text-primary">NB</span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">Northwind Builders</p>
              <p className="truncate text-xs text-muted-foreground">Invoice INV-2041 is due on Friday</p>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}

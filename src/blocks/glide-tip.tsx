// Glide tip: one tooltip for a whole toolbar. The first hover waits a moment,
// then the tip pops in; after that, moving to another button doesn't spawn a
// new tooltip: the same one glides over, stretches or shrinks to fit the new
// label, and the text slides in from the side you came from. Leaving hides it
// after a short grace, and coming back soon after skips the wait. Keyboard
// focus shows it at once and Escape hides it; the active button points at it
// with aria-describedby.

import { useEffect, useId, useLayoutEffect, useRef, useState, type ComponentType } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Archive, Bookmark, Copy, Pencil, Share, Trash } from "lucide-react";

import { cn } from "@/lib/cn";

export type GlideTipItem = { id: string; label: string; shortcut?: string; icon: ComponentType<{ className?: string }> };

export type GlideTipProps = {
  items?: GlideTipItem[];
  /** Wait before the first tooltip appears, in ms. */
  delay?: number;
  /** Spring liveliness of the glide, 0 to 100. */
  bounce?: number;
  placement?: "top" | "bottom";
  onAction?: (id: string) => void;
  className?: string;
};

const DEFAULT_ITEMS: GlideTipItem[] = [
  { id: "edit", label: "Edit", shortcut: "E", icon: Pencil },
  { id: "duplicate", label: "Duplicate", shortcut: "⌘D", icon: Copy },
  { id: "share", label: "Share with team", shortcut: "⇧S", icon: Share },
  { id: "save", label: "Save", shortcut: "S", icon: Bookmark },
  { id: "archive", label: "Archive", shortcut: "A", icon: Archive },
  { id: "delete", label: "Delete", shortcut: "⌫", icon: Trash },
];

const GRACE_MS = 140;
const WARM_MS = 500;

export function GlideTip({ items = DEFAULT_ITEMS, delay = 400, bounce = 25, placement = "top", onAction, className }: GlideTipProps) {
  const tipId = useId();
  const bar = useRef<HTMLDivElement>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const measures = useRef<(HTMLSpanElement | null)[]>([]);
  const [widths, setWidths] = useState<number[]>([]);
  const [active, setActive] = useState<number | null>(null);
  const [shown, setShown] = useState(false);
  const [from, setFrom] = useState(0);
  const timers = useRef<{ show?: number; hide?: number; warmUntil: number }>({ warmUntil: 0 });

  // Measure each label once (and when the items change) so the tip can size itself exactly.
  useLayoutEffect(() => {
    setWidths(measures.current.map((m) => (m ? Math.ceil(m.getBoundingClientRect().width) : 0)));
  }, [items]);
  useEffect(() => () => {
    window.clearTimeout(timers.current.show);
    window.clearTimeout(timers.current.hide);
  }, []);

  const center = (i: number) => {
    const b = buttons.current[i];
    return b ? b.offsetLeft + b.offsetWidth / 2 : 0;
  };

  const enter = (i: number, immediate = false) => {
    const t = timers.current;
    window.clearTimeout(t.hide);
    if (active !== null) setFrom(Math.sign(center(i) - center(active)));
    setActive(i);
    if (shown) return;
    window.clearTimeout(t.show);
    if (immediate || Date.now() < t.warmUntil) setShown(true);
    else t.show = window.setTimeout(() => setShown(true), delay);
  };
  const leave = () => {
    const t = timers.current;
    window.clearTimeout(t.show);
    t.hide = window.setTimeout(() => {
      setShown(false);
      setActive(null);
      t.warmUntil = Date.now() + WARM_MS;
    }, GRACE_MS);
  };

  const item = active !== null ? items[active] : null;
  const w = active !== null ? (widths[active] ?? 60) + 20 : 0;
  const x = active !== null ? center(active) - w / 2 : 0;
  const spring = { type: "spring" as const, bounce: bounce / 200, visualDuration: 0.28 };
  const label = (it: GlideTipItem) => (
    <>
      {it.label}
      {it.shortcut && <kbd className="ms-2 font-sans text-[11px] text-background/60">{it.shortcut}</kbd>}
    </>
  );

  return (
    <div
      ref={bar}
      role="toolbar"
      aria-label="Message actions"
      onPointerLeave={leave}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          setShown(false);
          setActive(null);
        }
      }}
      className={cn("relative flex items-center gap-0.5 rounded-xl border bg-card p-1 shadow-card", className)}
    >
      {/* Off-screen copies of each label, used only for measuring. */}
      <span aria-hidden className="pointer-events-none invisible absolute start-0 top-0 flex flex-col whitespace-nowrap text-xs font-medium">
        {items.map((it, i) => (
          <span
            key={it.id}
            ref={(el) => {
              measures.current[i] = el;
            }}
            className="w-max"
          >
            {label(it)}
          </span>
        ))}
      </span>

      {items.map((it, i) => {
        const Icon = it.icon;
        return (
          <button
            key={it.id}
            ref={(el) => {
              buttons.current[i] = el;
            }}
            type="button"
            aria-label={it.label}
            aria-describedby={shown && active === i ? tipId : undefined}
            onPointerEnter={() => enter(i)}
            onFocus={(e) => enter(i, e.currentTarget.matches(":focus-visible"))}
            onBlur={leave}
            onClick={() => onAction?.(it.id)}
            className={cn(
              "flex size-10 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
              "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
              it.id === "delete" && "hover:text-destructive",
            )}
          >
            <Icon className="size-[18px]" />
          </button>
        );
      })}

      <AnimatePresence>
        {shown && item && (
          <motion.div
            id={tipId}
            role="tooltip"
            initial={{ opacity: 0, scale: 0.85, x, width: w, y: placement === "top" ? 4 : -4 }}
            animate={{ opacity: 1, scale: 1, x, width: w, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.12 } }}
            transition={spring}
            style={{ left: 0, transformOrigin: placement === "top" ? "50% 100%" : "50% 0%" }}
            className={cn(
              "pointer-events-none absolute z-20 flex h-7 items-center justify-center overflow-hidden rounded-lg bg-foreground text-xs font-medium text-background shadow-raised",
              placement === "top" ? "bottom-full mb-2" : "top-full mt-2",
            )}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={item.id}
                dir="auto"
                className="whitespace-nowrap"
                initial={{ opacity: 0, x: from * 14, filter: "blur(2px)" }}
                animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, x: from * -14, filter: "blur(2px)" }}
                transition={{ duration: 0.18, ease: "easeOut" }}
              >
                {label(item)}
              </motion.span>
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

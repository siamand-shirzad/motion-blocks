// Toast stack: notifications collapsed into a neat deck, newest in front and
// the older ones peeking out behind it, scaled down. Hover the deck (or tab
// into it) and the cards spring apart into a readable list; move away and they
// fold back. Each card can be dismissed, and the others close the gap.
// The deck is a labelled list; expanding on focus-within means keyboard users
// get the same view as pointer users.

import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";

import { cn } from "@/lib/cn";

export type StackItem = { id: string; title: string; body?: string; time?: string; icon?: ReactNode };

export type ToastStackProps = {
  items?: StackItem[];
  onDismiss?: (id: string) => void;
  /** Space between cards when expanded, in px. */
  gap?: number;
  /** How far each older card peeks out when collapsed, in px. */
  peek?: number;
  /** How much smaller each older card is when collapsed, 0–0.2. */
  shrink?: number;
  /** How lively the cards move, 0 (none) to 100. */
  bounce?: number;
  /** Keep it open regardless of hover (useful on touch screens). */
  expanded?: boolean;
  className?: string;
};

const CARD_H = 68;
const MAX_PEEKING = 3;

const DEFAULT_ITEMS: StackItem[] = [
  { id: "1", title: "Deploy succeeded", body: "web-app · production is live", time: "now" },
  { id: "2", title: "Maya mentioned you", body: "“Can you check the onboarding copy?”", time: "2m" },
  { id: "3", title: "Invoice paid", body: "Northwind paid $2,400.00", time: "14m" },
  { id: "4", title: "Weekly report ready", body: "Traffic is up 12% on last week", time: "1h" },
];

export function ToastStack({ items: given, onDismiss, gap = 10, peek = 12, shrink = 0.06, bounce = 30, expanded: forced, className }: ToastStackProps) {
  const [local, setLocal] = useState(DEFAULT_ITEMS);
  const items = given ?? local;
  const dismiss = (id: string) => {
    if (!given) setLocal((l) => l.filter((i) => i.id !== id));
    onDismiss?.(id);
  };

  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const open = forced || hovered || focused;

  const n = items.length;
  const height = n === 0 ? 0 : open ? n * CARD_H + (n - 1) * gap : CARD_H + Math.min(n - 1, MAX_PEEKING - 1) * peek;
  const spring = { type: "spring" as const, stiffness: 380, damping: 34 - bounce * 0.22 };

  return (
    <motion.ol
      aria-label={`Notifications, ${n}`}
      className={cn("relative w-80 max-w-full", className)}
      animate={{ height }}
      transition={spring}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
      }}
    >
      <AnimatePresence initial={false}>
        {items.map((item, i) => {
          const hidden = !open && i >= MAX_PEEKING;
          return (
            <motion.li
              key={item.id}
              className="absolute inset-x-0 bottom-0"
              style={{ height: CARD_H, zIndex: n - i, transformOrigin: "50% 0%" }}
              initial={{ opacity: 0, y: 28, scale: 0.96 }}
              animate={{
                opacity: hidden ? 0 : 1,
                y: open ? -i * (CARD_H + gap) : -i * peek,
                scale: open ? 1 : 1 - Math.min(i, MAX_PEEKING) * shrink,
              }}
              exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.2 } }}
              transition={spring}
              aria-hidden={hidden || undefined}
            >
              <div className="flex h-full items-center gap-3 rounded-xl border bg-popover px-3.5 pe-11 text-popover-foreground shadow-raised">
                <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">
                  {item.icon ?? item.title.charAt(0)}
                </span>
                {/* Back cards show a blank face when folded, so only the front one reads. */}
                <motion.div className="min-w-0 flex-1" animate={{ opacity: open || i === 0 ? 1 : 0 }} transition={{ duration: 0.15 }}>
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="truncate text-sm font-medium">{item.title}</p>
                    {item.time && <span className="shrink-0 text-[11px] text-muted-foreground">{item.time}</span>}
                  </div>
                  {item.body && <p className="truncate text-xs text-muted-foreground">{item.body}</p>}
                </motion.div>
                <button
                  type="button"
                  tabIndex={hidden ? -1 : 0}
                  aria-label={`Dismiss: ${item.title}`}
                  onClick={() => dismiss(item.id)}
                  className={cn(
                    "absolute end-1 top-1/2 flex size-10 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-opacity hover:text-foreground focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                    open || i === 0 ? "opacity-100" : "opacity-0",
                  )}
                >
                  <X className="size-3.5" />
                </button>
              </div>
            </motion.li>
          );
        })}
      </AnimatePresence>
    </motion.ol>
  );
}

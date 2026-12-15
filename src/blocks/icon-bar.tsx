// Icon bar: a tab bar of icons where the chosen tab stretches into a pill that
// shows its label. The pill slides between tabs (shared layout) while the label
// unrolls from behind the icon, so the bar breathes instead of jumping; a small
// badge can sit on any icon and pops when its count changes.
// Accessibility: a role="tablist" of role="tab" buttons with aria-selected,
// names on every tab even when the label is hidden, roving tabindex and
// ← → Home End (mirrored in RTL) to move and select.

import { useId, useRef, useState, type ComponentType, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { AnimatePresence, motion } from "motion/react";

import { cn } from "@/lib/cn";

export type IconBarItem = { id: string; label: string; icon: ComponentType<{ className?: string }>; badge?: number };

export type IconBarProps = {
  items?: IconBarItem[];
  value?: string;
  defaultValue?: string;
  onChange?: (id: string) => void;
  label?: string;
  /** When labels show: only on the chosen tab, or never. */
  labels?: "active" | "never";
  /** How lively the pill moves, 0 (none) to 100. */
  bounce?: number;
  /** soft: tinted pill. solid: filled with the primary colour. */
  tone?: "soft" | "solid";
  className?: string;
};

export function IconBar({ items = [], value: controlled, defaultValue, onChange, label = "Sections", labels = "active", bounce = 30, tone = "soft", className }: IconBarProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [inner, setInner] = useState(defaultValue ?? items[0]?.id);
  const value = controlled ?? inner;
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const spring = { type: "spring", stiffness: 480, damping: 36 - bounce * 0.22 } as const;

  const select = (id: string) => {
    setInner(id);
    onChange?.(id);
  };
  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const at = items.findIndex((t) => t.id === value);
    const last = items.length - 1;
    let n = -1;
    if (e.key === (rtl ? "ArrowLeft" : "ArrowRight")) n = at === last ? 0 : at + 1;
    else if (e.key === (rtl ? "ArrowRight" : "ArrowLeft")) n = at <= 0 ? last : at - 1;
    else if (e.key === "Home") n = 0;
    else if (e.key === "End") n = last;
    if (n < 0) return;
    e.preventDefault();
    select(items[n].id);
    tabs.current[n]?.focus();
  };

  return (
    <div role="tablist" aria-label={label} onKeyDown={onKey} className={cn("inline-flex items-center gap-1 rounded-full border bg-card p-1.5 shadow-raised", className)}>
      {items.map((t, i) => {
        const on = t.id === value;
        const Icon = t.icon;
        return (
          <motion.button
            key={t.id}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            layout
            transition={spring}
            type="button"
            role="tab"
            aria-selected={on}
            aria-label={t.badge ? `${t.label}, ${t.badge} new` : t.label}
            tabIndex={on ? 0 : -1}
            onClick={() => select(t.id)}
            whileTap={{ scale: 0.94 }}
            className={cn(
              "relative flex h-11 min-w-11 items-center justify-center gap-2 rounded-full px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
              on ? (tone === "solid" ? "text-primary-foreground" : "text-accent-foreground") : "text-muted-foreground hover:text-foreground",
            )}
          >
            {on && (
              <motion.span
                layoutId={`${uid}-pill`}
                transition={spring}
                className={cn("absolute inset-0 rounded-full", tone === "solid" ? "bg-primary shadow-card" : "bg-accent")}
              />
            )}
            <motion.span layout="position" transition={spring} className="relative inline-flex">
              <Icon className="size-5" />
              <AnimatePresence>
                {!!t.badge && (
                  <motion.span
                    key={t.badge}
                    initial={{ scale: 0.4 }}
                    animate={{ scale: 1 }}
                    exit={{ scale: 0 }}
                    transition={{ type: "spring", stiffness: 700, damping: 18 }}
                    className="absolute -end-1.5 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] leading-none font-semibold text-background ring-2 ring-card tabular-nums"
                  >
                    {t.badge > 9 ? "9+" : t.badge}
                  </motion.span>
                )}
              </AnimatePresence>
            </motion.span>
            <AnimatePresence initial={false} mode="popLayout">
              {on && labels === "active" && (
                <motion.span
                  key="label"
                  className="relative whitespace-nowrap"
                  initial={{ opacity: 0, x: -6, filter: "blur(3px)" }}
                  animate={{ opacity: 1, x: 0, filter: "blur(0px)", transition: { delay: 0.05, duration: 0.2 } }}
                  exit={{ opacity: 0, filter: "blur(3px)", transition: { duration: 0.08 } }}
                >
                  {t.label}
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>
        );
      })}
    </div>
  );
}

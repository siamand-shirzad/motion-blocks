// Morph tabs: a tab strip whose highlight stretches onto the next tab, and a
// panel whose height eases to fit the new contents. The highlight is one
// shared surface (layout id), not a cross-fade, and the panel resizes on the
// same spring so a short note and a longer list don't jump.
// Arrow keys move along the strip (mirrored in RTL), Home and End jump to
// the ends, and the selected tab's panel is labelled for assistive tech.
// Reduced motion snaps both the highlight and the panel.

import { useRef, useState, type ReactNode } from "react";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion, type Transition } from "motion/react";

import { cn } from "@/lib/cn";

export type MorphTab = { id: string; label: string; content: ReactNode };

export type MorphTabsProps = {
  tabs?: MorphTab[];
  /** How lively the highlight and the panel land, 0 (none) to 100. */
  bounce?: number;
  /** Corner radius in px of the panel. */
  corner?: number;
  className?: string;
};

const DEFAULT_TABS: MorphTab[] = [
  {
    id: "today",
    label: "Today",
    content: (
      <div>
        <p className="text-sm font-medium">Ship the filter groups</p>
        <p className="mt-1 text-sm text-muted-foreground">Show and category are separate, so a saved block can still sit in its category.</p>
        <p className="mt-3 text-xs text-muted-foreground tabular-nums">Due 4:30 pm</p>
      </div>
    ),
  },
  {
    id: "week",
    label: "This week",
    content: (
      <ul className="flex flex-col gap-2 text-sm">
        {["Record the playback morph", "Check RTL on the tab strip", "Write the chip keyboard path", "Cut anything that only decorates"].map((item) => (
          <li key={item} className="flex items-center gap-2">
            <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-primary" />
            {item}
          </li>
        ))}
      </ul>
    ),
  },
  {
    id: "notes",
    label: "Notes",
    content: (
      <p className="text-sm leading-6 text-muted-foreground">
        The highlight is one shape moving between tabs. The panel below grows or shrinks with the text, so the card never snaps to a new height. Escape is left to the page; arrows stay on the strip.
      </p>
    ),
  },
];

export function MorphTabs({ tabs = DEFAULT_TABS, bounce = 28, corner = 18, className }: MorphTabsProps) {
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  const spring: Transition = reduced ? { duration: 0 } : { type: "spring", stiffness: 420, damping: Math.max(16, 36 - bounce * 0.18) };
  const current = tabs[Math.min(index, Math.max(0, tabs.length - 1))];
  const go = (next: number) => {
    const i = (next + tabs.length) % tabs.length;
    setIndex(i);
    buttons.current[i]?.focus();
  };

  return (
    <LayoutGroup id="morph-tabs">
      <div className={cn("w-full max-w-sm", className)}>
        <div role="tablist" aria-label="Schedule" className="flex gap-1 rounded-full bg-muted/70 p-1">
          {tabs.map((tab, i) => {
            const on = tab.id === current?.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  buttons.current[i] = el;
                }}
                type="button"
                role="tab"
                id={`morph-tab-${tab.id}`}
                aria-selected={on}
                aria-controls={`morph-panel-${tab.id}`}
                tabIndex={on ? 0 : -1}
                onClick={() => setIndex(i)}
                onKeyDown={(e) => {
                  const rtl = e.currentTarget.closest("[dir]")?.getAttribute("dir") === "rtl" || document.documentElement.dir === "rtl";
                  const prev = e.key === (rtl ? "ArrowRight" : "ArrowLeft") || e.key === "ArrowUp";
                  const next = e.key === (rtl ? "ArrowLeft" : "ArrowRight") || e.key === "ArrowDown";
                  if (prev) (e.preventDefault(), go(i - 1));
                  else if (next) (e.preventDefault(), go(i + 1));
                  else if (e.key === "Home") (e.preventDefault(), go(0));
                  else if (e.key === "End") (e.preventDefault(), go(tabs.length - 1));
                }}
                className={cn(
                  "relative h-9 flex-1 rounded-full text-xs font-medium focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                  on ? "text-background" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {on && <motion.span layoutId="morph-tab-pill" className="absolute inset-0 rounded-full bg-foreground" style={{ borderRadius: 999 }} transition={spring} />}
                <span className="relative">{tab.label}</span>
              </button>
            );
          })}
        </div>
        <motion.div layout transition={spring} style={{ borderRadius: corner }} className="mt-2 overflow-hidden border bg-card shadow-card">
          <AnimatePresence mode="popLayout" initial={false}>
            {current && (
              <motion.div
                key={current.id}
                role="tabpanel"
                id={`morph-panel-${current.id}`}
                aria-labelledby={`morph-tab-${current.id}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={reduced ? { duration: 0 } : { duration: 0.18 }}
                className="p-4"
              >
                {current.content}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </LayoutGroup>
  );
}

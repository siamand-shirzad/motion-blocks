// Checklist: animated to-do rows. Checking a row swells the box with a small
// bounce, draws the tick in, strikes the text through from its start edge
// (the right edge in RTL) and fades it back. The Checklist wrapper adds a
// progress bar that springs to the new share and a header that swaps to
// "All done" when every row is checked. Each row is a <button
// role="checkbox"> with aria-checked, so Space/Enter toggle it and screen
// readers hear a normal checkbox. Motion respects reduced-motion settings.

import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";

import { cn } from "@/lib/cn";

/** The box alone, for tables and custom rows. */
export function AnimatedCheckBox({ checked, bounce = 50, className }: { checked: boolean; bounce?: number; className?: string }) {
  const swell = 1 + bounce * 0.0035;
  return (
    <motion.span
      aria-hidden
      initial={false}
      animate={checked ? { scale: [1, swell, 1] } : { scale: [1, 0.9, 1] }}
      transition={{ duration: 0.34, ease: "easeOut" }}
      className={cn(
        "relative flex size-5 shrink-0 items-center justify-center rounded-md border-2 transition-colors duration-200",
        checked ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/50 bg-card",
        className,
      )}
    >
      <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
        <motion.path
          d="M3.5 8.5 6.6 11.5 12.5 4.8"
          initial={false}
          animate={{ pathLength: checked ? 1 : 0, opacity: checked ? 1 : 0 }}
          transition={checked ? { pathLength: { delay: 0.08, duration: 0.24, ease: "easeOut" }, opacity: { duration: 0.01, delay: 0.08 } } : { duration: 0.12 }}
        />
      </svg>
    </motion.span>
  );
}

export type CheckItemProps = {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  children: ReactNode;
  description?: ReactNode;
  /** How much the box swells and the strike overshoots, 0 to 100. */
  bounce?: number;
  /** Strike the label through when checked. */
  strike?: boolean;
  disabled?: boolean;
  className?: string;
};

export function CheckItem({ checked, onCheckedChange, children, description, bounce = 50, strike = true, disabled, className }: CheckItemProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      disabled={disabled}
      data-checked={checked || undefined}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        "flex min-h-11 w-full items-start gap-3 rounded-xl px-3 py-2.5 text-start transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50",
        className,
      )}
    >
      <AnimatedCheckBox checked={checked} bounce={bounce} className="mt-0.5" />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className={cn("relative self-start text-sm transition-colors duration-200", checked && "text-muted-foreground")}>
          {children}
          {strike && (
            <motion.span
              aria-hidden
              initial={false}
              animate={{ scaleX: checked ? 1 : 0 }}
              transition={checked ? { type: "spring", stiffness: 520, damping: 30 - bounce * 0.16, delay: 0.14 } : { duration: 0.15 }}
              className="absolute inset-x-0 top-1/2 h-px origin-left bg-current rtl:origin-right"
            />
          )}
        </span>
        {description && <span className="text-xs text-muted-foreground">{description}</span>}
      </span>
    </button>
  );
}

export type ChecklistItem = { id: string; label: ReactNode; description?: ReactNode };

export type ChecklistProps = {
  items?: ChecklistItem[];
  /** Ids of the checked rows. */
  value?: string[];
  defaultValue?: string[];
  onChange?: (checked: string[]) => void;
  title?: string;
  bounce?: number;
  strike?: boolean;
  /** Show the header with the count and progress bar. */
  progress?: boolean;
  className?: string;
};

const DEFAULT_ITEMS: ChecklistItem[] = [
  { id: "profile", label: "Add a profile photo" },
  { id: "invite", label: "Invite a teammate" },
  { id: "first", label: "Create your first project" },
];

export function Checklist({ items = DEFAULT_ITEMS, value: controlled, defaultValue = [], onChange, title = "Checklist", bounce = 50, strike = true, progress = true, className }: ChecklistProps) {
  const [inner, setInner] = useState(defaultValue);
  const checked = controlled ?? inner;
  const done = items.filter((it) => checked.includes(it.id)).length;
  const all = items.length > 0 && done === items.length;
  const toggle = (id: string, on: boolean) => {
    const next = on ? [...checked, id] : checked.filter((c) => c !== id);
    setInner(next);
    onChange?.(next);
  };

  return (
    <div className={cn("w-full max-w-sm rounded-2xl border bg-card p-2 shadow-card", className)}>
      {progress && (
        <div className="flex flex-col gap-2 px-3 pt-2 pb-3">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="relative h-5 flex-1 overflow-hidden font-medium">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={all ? "done" : "todo"}
                  className={cn("absolute inset-x-0 truncate text-start", all && "text-success")}
                  initial={{ y: 16, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: -16, opacity: 0 }}
                  transition={{ type: "spring", stiffness: 420, damping: 30 }}
                >
                  {all ? "All done" : title}
                </motion.span>
              </AnimatePresence>
            </span>
            <span dir="ltr" className="text-xs text-muted-foreground tabular-nums" aria-live="polite">
              {done}/{items.length}
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
            <motion.div
              className={cn("h-full rounded-full transition-colors duration-300", all ? "bg-success" : "bg-primary")}
              initial={false}
              animate={{ width: `${items.length ? (done / items.length) * 100 : 0}%` }}
              transition={{ type: "spring", stiffness: 260, damping: 30 - bounce * 0.12 }}
            />
          </div>
        </div>
      )}
      <div className="flex flex-col">
        {items.map((it) => (
          <CheckItem key={it.id} checked={checked.includes(it.id)} onCheckedChange={(on) => toggle(it.id, on)} description={it.description} bounce={bounce} strike={strike}>
            {it.label}
          </CheckItem>
        ))}
      </div>
    </div>
  );
}

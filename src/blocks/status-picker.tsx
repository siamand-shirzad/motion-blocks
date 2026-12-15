// Status picker: an issue-status badge. Press it to open the list of statuses;
// pick one and the badge morphs: its little progress ring fills or empties to
// the new stage, the colour shifts, the label rolls to the new word and the
// pill resizes to fit (layout animation). Shortcuts 1–6 pick while it is open.
// Accessibility: the badge is a button with aria-haspopup="menu"; the list is a
// role="menu" of role="menuitemradio" items with roving focus (↑ ↓ Home End),
// Escape or a press outside closes and returns focus to the badge.

import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, X } from "lucide-react";

import { cn } from "@/lib/cn";

export type Status = { id: string; label: string; color: string; progress: number; dashed?: boolean; done?: boolean; canceled?: boolean };

export type StatusPickerProps = {
  statuses?: Status[];
  value?: string;
  defaultValue?: string;
  onChange?: (id: string) => void;
  /** soft: tinted pill. outline: bordered pill. */
  variant?: "soft" | "outline";
  /** Hide the label and show only the ring. */
  compact?: boolean;
  /** How lively the badge morphs, 0 (none) to 100. */
  bounce?: number;
  className?: string;
};

export const STATUSES: Status[] = [
  { id: "backlog", label: "Backlog", color: "var(--muted-foreground)", progress: 0, dashed: true },
  { id: "todo", label: "Todo", color: "var(--foreground)", progress: 0 },
  { id: "progress", label: "In progress", color: "var(--warning)", progress: 0.5 },
  { id: "review", label: "In review", color: "var(--primary)", progress: 0.75 },
  { id: "done", label: "Done", color: "var(--success)", progress: 1, done: true },
  { id: "canceled", label: "Canceled", color: "var(--destructive)", progress: 1, canceled: true },
];

/** A ring with a pie inside that fills to the status's progress. */
export function StatusRing({ status, size = 16 }: { status: Status; size?: number }) {
  const spring = { type: "spring", stiffness: 260, damping: 26 } as const;
  return (
    <span className="relative inline-flex shrink-0" style={{ width: size, height: size, color: status.color }}>
      <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden className="transition-colors duration-300">
        <motion.circle
          cx="8"
          cy="8"
          r="6.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          initial={false}
          animate={{ strokeDasharray: status.dashed ? "2 2.1" : "41 0" }}
          transition={{ duration: 0.3 }}
        />
        <motion.circle
          cx="8"
          cy="8"
          r="3"
          fill="none"
          stroke="currentColor"
          strokeWidth="6"
          transform="rotate(-90 8 8)"
          initial={false}
          animate={{ pathLength: status.progress, opacity: status.progress > 0 ? 1 : 0 }}
          transition={spring}
        />
      </svg>
      <AnimatePresence>
        {(status.done || status.canceled) && (
          <motion.span
            key={status.id}
            className="absolute inset-0 flex items-center justify-center text-background"
            initial={{ scale: 0, rotate: -45 }}
            animate={{ scale: 1, rotate: 0 }}
            exit={{ scale: 0 }}
            transition={{ type: "spring", stiffness: 600, damping: 22, delay: 0.12 }}
          >
            {status.done ? <Check style={{ width: size * 0.62, height: size * 0.62 }} strokeWidth={3.5} /> : <X style={{ width: size * 0.6, height: size * 0.6 }} strokeWidth={3.5} />}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}

export function StatusPicker({
  statuses = STATUSES,
  value: controlled,
  defaultValue = "progress",
  onChange,
  variant = "soft",
  compact = false,
  bounce = 35,
  className,
}: StatusPickerProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [inner, setInner] = useState(defaultValue);
  const value = controlled ?? inner;
  const current = statuses.find((s) => s.id === value) ?? statuses[0];
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    if (!open) return;
    const i = Math.max(0, statuses.findIndex((s) => s.id === value));
    requestAnimationFrame(() => items.current[i]?.focus());
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
    // Focus the current item only when the menu opens.
  }, [open]);

  const choose = (id: string) => {
    setInner(id);
    onChange?.(id);
    setOpen(false);
    trigger.current?.focus();
  };

  const onMenuKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const list = items.current.filter(Boolean) as HTMLButtonElement[];
    const at = list.indexOf(document.activeElement as HTMLButtonElement);
    const go = (i: number) => list[(i + list.length) % list.length]?.focus();
    if (e.key === "ArrowDown") go(at + 1);
    else if (e.key === "ArrowUp") go(at - 1);
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(list.length - 1);
    else if (e.key === "Escape") {
      setOpen(false);
      trigger.current?.focus();
    } else if (e.key === "Tab") {
      setOpen(false);
      return;
    }
    else if (/^[1-9]$/.test(e.key) && statuses[Number(e.key) - 1]) choose(statuses[Number(e.key) - 1].id);
    else return;
    e.preventDefault();
  };

  const morph = { type: "spring", stiffness: 500, damping: 34 - bounce * 0.2 } as const;

  return (
    <div ref={root} className={cn("relative inline-flex", className)}>
      <motion.button
        ref={trigger}
        layout
        transition={morph}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Status: ${current.label}`}
        onClick={() => setOpen((o) => !o)}
        whileTap={{ scale: 0.95 }}
        style={{
          borderRadius: 999,
          background: variant === "soft" ? `color-mix(in oklch, ${current.color} 14%, var(--card))` : "var(--card)",
          borderColor: variant === "outline" ? `color-mix(in oklch, ${current.color} 45%, var(--border))` : "transparent",
        }}
        className={cn(
          "flex h-10 items-center gap-2 border text-sm font-medium shadow-card transition-[background-color,border-color] duration-300 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
          compact ? "w-10 justify-center" : "ps-3 pe-3.5",
        )}
      >
        <motion.span layout="position" transition={morph} className="inline-flex">
          <StatusRing status={current} />
        </motion.span>
        {!compact && (
          <span className="relative overflow-hidden">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={current.id}
                className="block whitespace-nowrap"
                initial={{ y: 14, opacity: 0, filter: "blur(2px)" }}
                animate={{ y: 0, opacity: 1, filter: "blur(0px)" }}
                exit={{ y: -14, opacity: 0, filter: "blur(2px)" }}
                transition={morph}
              >
                {current.label}
              </motion.span>
            </AnimatePresence>
          </span>
        )}
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            aria-label="Change status"
            onKeyDown={onMenuKey}
            initial={{ opacity: 0, y: -6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.97, transition: { duration: 0.12 } }}
            transition={{ type: "spring", stiffness: 520, damping: 34 }}
            className="absolute start-0 top-12 z-50 w-52 origin-top-left rounded-2xl border bg-popover p-1.5 text-popover-foreground shadow-raised rtl:origin-top-right"
          >
            {statuses.map((s, i) => {
              const on = s.id === current.id;
              return (
                <motion.button
                  key={s.id}
                  ref={(el) => {
                    items.current[i] = el;
                  }}
                  type="button"
                  role="menuitemradio"
                  aria-checked={on}
                  tabIndex={-1}
                  onClick={() => choose(s.id)}
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.025 }}
                  className="group relative flex h-10 w-full items-center gap-2.5 rounded-xl px-2.5 text-start text-sm outline-none hover:bg-muted focus-visible:bg-muted"
                >
                  <StatusRing status={s} />
                  <span className="flex-1">{s.label}</span>
                  {on && <motion.span layoutId={`${uid}-dot`} className="size-1.5 rounded-full" style={{ background: s.color }} />}
                  <kbd className="text-[11px] text-muted-foreground tabular-nums">{i + 1}</kbd>
                </motion.button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

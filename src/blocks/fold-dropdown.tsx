// Fold dropdown: a menu that unfolds like a paper map. Press the trigger and
// the panels hinge open one after another from the top edge, each catching a
// little shade as it turns; closing folds them back up in reverse. The chevron
// flips with the first fold. Choose a row and the trigger's text rolls over.
// Accessibility: the trigger is a button with aria-haspopup="menu"; the list is
// a role="menu" of role="menuitemradio" rows with roving focus (↑ ↓ Home End),
// Escape or a press outside folds it and returns focus to the trigger. Under
// reduced motion the panels just fade.

import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check, ChevronDown } from "lucide-react";

import { cn } from "@/lib/cn";

export type FoldOption = { value: string; label: string };

export type FoldDropdownProps = {
  options?: FoldOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  label?: string;
  /** Delay between panels as they unfold, in ms. */
  stagger?: number;
  /** Depth of the 3D effect: lower is more dramatic. */
  perspective?: number;
  /** How lively each panel lands, 0 (none) to 100. */
  bounce?: number;
  className?: string;
};

const DEFAULT_OPTIONS: FoldOption[] = [
  { value: "newest", label: "Newest" },
  { value: "oldest", label: "Oldest" },
  { value: "popular", label: "Most popular" },
];

export function FoldDropdown({
  options = DEFAULT_OPTIONS,
  value: controlled,
  defaultValue,
  onChange,
  label = "Sort by",
  stagger = 55,
  perspective = 520,
  bounce = 30,
  className,
}: FoldDropdownProps) {
  const reduce = useReducedMotion();
  const [inner, setInner] = useState(defaultValue ?? options[0]?.value);
  const value = controlled ?? inner;
  const current = options.find((o) => o.value === value) ?? options[0];
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const rows = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    if (!open) return;
    const i = Math.max(0, options.findIndex((o) => o.value === value));
    const t = window.setTimeout(() => rows.current[i]?.focus(), 30);
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener("pointerdown", away);
    };
    // Focus the chosen row only when the menu opens.
  }, [open]);

  const choose = (v: string) => {
    setInner(v);
    onChange?.(v);
    setOpen(false);
    trigger.current?.focus();
  };

  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const list = rows.current.filter(Boolean) as HTMLButtonElement[];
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
    else return;
    e.preventDefault();
  };

  const n = options.length;
  const s = stagger / 1000;
  const damping = 22 - bounce * 0.12;

  return (
    <div ref={root} className={cn("relative inline-block w-60", className)}>
      <button
        ref={trigger}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className="relative z-20 flex h-11 w-full items-center gap-2 rounded-xl border bg-card ps-3.5 pe-3 text-sm shadow-card transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <span className="text-muted-foreground">{label}</span>
        <span className="relative h-5 min-w-0 flex-1 overflow-hidden text-start font-medium">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={current?.value}
              className="block truncate"
              initial={{ y: 18, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -18, opacity: 0 }}
              transition={{ type: "spring", stiffness: 500, damping: 34 }}
            >
              {current?.label}
            </motion.span>
          </AnimatePresence>
        </span>
        <motion.span animate={{ rotateX: open ? 180 : 0 }} transition={{ type: "spring", stiffness: 400, damping: 24 }} className="inline-flex text-muted-foreground">
          <ChevronDown className="size-4" />
        </motion.span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            aria-label={label}
            onKeyDown={onKey}
            className="absolute inset-x-0 top-[calc(100%+6px)] z-10"
            style={{ perspective }}
            initial="folded"
            animate="open"
            exit="folded"
          >
            {options.map((o, i) => {
              const on = o.value === current?.value;
              const last = i === n - 1;
              return (
                <motion.div
                  key={o.value}
                  style={{ transformOrigin: "50% 0%", transformStyle: "preserve-3d" }}
                  variants={{
                    folded: reduce
                      ? { opacity: 0, transition: { duration: 0.1 } }
                      : { rotateX: -92, opacity: 0, transition: { duration: 0.16, delay: (n - 1 - i) * s * 0.6, ease: "easeIn" } },
                    open: reduce
                      ? { opacity: 1, transition: { duration: 0.12 } }
                      : { rotateX: 0, opacity: 1, transition: { type: "spring", stiffness: 340, damping, delay: i * s } },
                  }}
                  className={cn(
                    "relative overflow-hidden border-x bg-popover text-popover-foreground",
                    i === 0 && "rounded-t-xl border-t",
                    last && "rounded-b-xl border-b shadow-raised",
                  )}
                >
                  <button
                    ref={(el) => {
                      rows.current[i] = el;
                    }}
                    type="button"
                    role="menuitemradio"
                    aria-checked={on}
                    tabIndex={-1}
                    onClick={() => choose(o.value)}
                    className={cn(
                      "flex h-11 w-full items-center gap-2.5 px-3.5 text-start text-sm outline-none transition-colors hover:bg-muted focus-visible:bg-muted",
                      !last && "border-b border-border/60",
                    )}
                  >
                    <span className={cn("flex-1", on && "font-medium")}>{o.label}</span>
                    {on && <Check className="size-4 text-primary" />}
                  </button>
                  {/* The shade a panel catches while it is still turning. */}
                  {!reduce && (
                    <motion.span
                      aria-hidden
                      className="pointer-events-none absolute inset-0 bg-foreground"
                      variants={{
                        folded: { opacity: 0.35, transition: { duration: 0.16, delay: (n - 1 - i) * s * 0.6 } },
                        open: { opacity: 0, transition: { duration: 0.35, delay: i * s + 0.05 } },
                      }}
                    />
                  )}
                </motion.div>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// Picker: a select whose list opens right over the trigger, with the chosen
// row landing exactly where the trigger's text was (the desktop way), so your
// eye never has to jump. The list grows out of the trigger with a spring, the
// rows ripple in from the chosen one outward, and the hover highlight slides
// between rows (shared layout) instead of blinking. Each option can preview
// itself: in the demo every typeface row is set in that typeface.
// Accessibility: the trigger is a button with aria-haspopup="listbox"; the open
// list is a role="listbox" using aria-activedescendant. ↑ ↓ Home End move,
// Enter or Space picks, typing jumps to a match, Escape or a press outside
// closes and returns focus to the trigger.

import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronsUpDown } from "lucide-react";

import { cn } from "@/lib/cn";

export type PickerOption = { value: string; label: string; hint?: string; style?: CSSProperties };

export type PickerProps = {
  options?: PickerOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  label?: string;
  /** Open with the chosen row over the trigger; off opens the list below. */
  alignSelected?: boolean;
  /** How lively the list opens, 0 (none) to 100. */
  bounce?: number;
  /** Corner radius in px. */
  corner?: number;
  className?: string;
};

const ROW = 40;
const PAD = 4;

const DEFAULT_OPTIONS: PickerOption[] = [
  { value: "sans", label: "Sans" },
  { value: "serif", label: "Serif" },
  { value: "mono", label: "Mono" },
];

export function Picker({
  options = DEFAULT_OPTIONS,
  value: controlled,
  defaultValue,
  onChange,
  label = "Choose",
  alignSelected = true,
  bounce = 25,
  corner = 12,
  className,
}: PickerProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [inner, setInner] = useState(defaultValue ?? options[0]?.value);
  const value = controlled ?? inner;
  const selectedIndex = Math.max(0, options.findIndex((o) => o.value === value));
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(selectedIndex);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: "", timer: 0 });

  useEffect(() => {
    if (!open) return;
    list.current?.focus();
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);
  useEffect(() => () => window.clearTimeout(typed.current.timer), []);

  const show = () => {
    setActive(selectedIndex);
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
    trigger.current?.focus();
  };
  const choose = (i: number) => {
    const v = options[i]?.value;
    if (v === undefined) return;
    setInner(v);
    onChange?.(v);
    close();
  };

  const onListKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const last = options.length - 1;
    if (e.key === "ArrowDown") setActive((a) => Math.min(last, a + 1));
    else if (e.key === "ArrowUp") setActive((a) => Math.max(0, a - 1));
    else if (e.key === "Home") setActive(0);
    else if (e.key === "End") setActive(last);
    else if (e.key === "Enter" || e.key === " ") choose(active);
    else if (e.key === "Escape") close();
    else if (e.key === "Tab") {
      setOpen(false);
      return;
    }
    else if (e.key.length === 1 && /\S/.test(e.key)) {
      window.clearTimeout(typed.current.timer);
      typed.current.text += e.key.toLowerCase();
      typed.current.timer = window.setTimeout(() => (typed.current.text = ""), 600);
      const hit = options.findIndex((o) => o.label.toLowerCase().startsWith(typed.current.text));
      if (hit >= 0) setActive(hit);
      return;
    } else return;
    e.preventDefault();
  };

  const current = options[selectedIndex];
  // Lift the list so the chosen row sits over the trigger.
  const top = alignSelected ? -(selectedIndex * ROW + PAD) + (44 - ROW) / 2 : 48;
  const originY = alignSelected ? selectedIndex * ROW + PAD + ROW / 2 : 0;
  const damping = 34 - bounce * 0.2;

  return (
    <div ref={root} className={cn("relative inline-block w-56", className)}>
      <button
        ref={trigger}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${label}: ${current?.label ?? ""}`}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            show();
          }
        }}
        style={{ borderRadius: corner }}
        className="flex h-11 w-full items-center gap-2 border bg-card ps-3.5 pe-2.5 text-start text-sm shadow-card transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <span className="min-w-0 flex-1 truncate" style={current?.style}>
          {current?.label}
        </span>
        <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            ref={list}
            role="listbox"
            tabIndex={-1}
            aria-label={label}
            aria-activedescendant={`${uid}-opt-${active}`}
            onKeyDown={onListKey}
            initial={{ opacity: 0, scaleY: 0.6, scaleX: 0.96 }}
            animate={{ opacity: 1, scaleY: 1, scaleX: 1 }}
            exit={{ opacity: 0, scaleY: 0.85, scaleX: 0.98, transition: { duration: 0.12 } }}
            transition={{ type: "spring", stiffness: 520, damping }}
            style={{ top, transformOrigin: `50% ${originY}px`, borderRadius: corner + 2, padding: PAD }}
            className="absolute inset-x-0 z-50 border bg-popover text-popover-foreground shadow-raised outline-none"
          >
            {options.map((o, i) => {
              const selected = i === selectedIndex;
              const isActive = i === active;
              return (
                <motion.div
                  key={o.value}
                  id={`${uid}-opt-${i}`}
                  role="option"
                  aria-selected={selected}
                  onPointerEnter={() => setActive(i)}
                  onClick={() => choose(i)}
                  initial={{ opacity: 0, y: alignSelected ? (i - selectedIndex) * -6 : -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.abs(alignSelected ? i - selectedIndex : i) * 0.025, type: "spring", stiffness: 500, damping: 34 }}
                  className="relative flex cursor-pointer items-center gap-2 ps-2.5 pe-2 text-sm select-none"
                  style={{ height: ROW }}
                >
                  {isActive && (
                    <motion.span
                      layoutId={`${uid}-hl`}
                      className="absolute inset-0 bg-accent"
                      style={{ borderRadius: corner - 2 }}
                      transition={{ type: "spring", stiffness: 600, damping: 42 }}
                    />
                  )}
                  <span className={cn("relative min-w-0 flex-1 truncate", isActive && "text-accent-foreground")} style={o.style}>
                    {o.label}
                  </span>
                  {o.hint && <span className="relative text-xs text-muted-foreground">{o.hint}</span>}
                  <span className="relative flex size-4 items-center justify-center">
                    {selected && (
                      <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 600, damping: 20, delay: 0.08 }}>
                        <Check className="size-4 text-primary" />
                      </motion.span>
                    )}
                  </span>
                </motion.div>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

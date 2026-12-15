// Status badge: a document status (Draft, Issued, Paid, Cancelled…) as a
// tinted pill that you can press to change. Pressing opens a small listbox of
// the allowed statuses right under the pill; picking one cross-fades the label
// while the pill's width springs to fit and its tint glides to the new tone.
// Live statuses ("Sending", "In transit") can pulse their dot. Colour is never
// the only signal: every status carries its word. The trigger is a real
// <button aria-haspopup="listbox">; the list uses arrows, Home/End, typeahead
// by first letter, Enter/Space to pick and Escape to close (focus returns to
// the pill). A read-only badge renders as plain text with no button.

import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronDown } from "lucide-react";

import { cn } from "@/lib/cn";

export type StatusTone = "neutral" | "info" | "success" | "warning" | "danger";
export type StatusOption = { value: string; label: string; tone: StatusTone; /** Pulse the dot (an ongoing state). */ live?: boolean; description?: string };

export type StatusBadgeProps = {
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  options?: StatusOption[];
  /** Press to change; false renders a read-only badge. */
  interactive?: boolean;
  size?: "sm" | "md";
  /** soft: tinted fill; outline: border only; solid: filled with the tone. */
  variant?: "soft" | "outline" | "solid";
  /** Pulse the dot on live statuses. */
  pulse?: boolean;
  /** Overshoot of the width spring, 0–100. */
  bounce?: number;
  label?: string;
  className?: string;
};

export const DOCUMENT_STATUSES: StatusOption[] = [
  { value: "draft", label: "Draft", tone: "neutral", description: "Editable, not sent yet" },
  { value: "issued", label: "Issued", tone: "info", description: "Numbered and sent to the customer" },
  { value: "in-transit", label: "In transit", tone: "warning", live: true, description: "Goods left the warehouse" },
  { value: "paid", label: "Paid", tone: "success", description: "Settled in full" },
  { value: "cancelled", label: "Cancelled", tone: "danger", description: "Kept for the record, no effect" },
];

// Warning yellow is too light for text on a light card, so its text is mixed toward the foreground.
const TONE_TEXT: Record<StatusTone, string> = {
  neutral: "var(--muted-foreground)",
  info: "var(--primary)",
  success: "color-mix(in oklab, var(--success) 85%, var(--foreground))",
  warning: "color-mix(in oklab, var(--warning) 55%, var(--foreground))",
  danger: "var(--destructive)",
};
const TONE_BASE: Record<StatusTone, string> = {
  neutral: "var(--muted-foreground)",
  info: "var(--primary)",
  success: "var(--success)",
  warning: "var(--warning)",
  danger: "var(--destructive)",
};

function toneStyle(tone: StatusTone, variant: StatusBadgeProps["variant"]) {
  const base = TONE_BASE[tone];
  if (variant === "solid")
    return { backgroundColor: base, color: tone === "warning" ? "var(--foreground)" : "var(--primary-foreground)", borderColor: base, dot: "currentColor" };
  return {
    backgroundColor: variant === "outline" ? "transparent" : `color-mix(in oklab, ${base} ${tone === "neutral" ? 10 : 13}%, transparent)`,
    color: TONE_TEXT[tone],
    borderColor: `color-mix(in oklab, ${base} ${variant === "outline" ? 55 : 28}%, transparent)`,
    dot: base,
  };
}

function Dot({ color, live }: { color: string; live: boolean }) {
  return (
    <span className="relative flex size-1.5 shrink-0" aria-hidden>
      {live && <span className="absolute inset-0 rounded-full opacity-60 motion-safe:animate-ping" style={{ backgroundColor: color }} />}
      <span className="relative size-1.5 rounded-full" style={{ backgroundColor: color }} />
    </span>
  );
}

export function StatusBadge({
  value: controlled,
  defaultValue,
  onChange,
  options = DOCUMENT_STATUSES,
  interactive = true,
  size = "md",
  variant = "soft",
  pulse = true,
  bounce = 30,
  label = "Status",
  className,
}: StatusBadgeProps) {
  const [inner, setInner] = useState(defaultValue ?? options[0]?.value);
  const value = controlled ?? inner;
  const current = options.find((o) => o.value === value) ?? options[0];
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const id = useId();
  const [up, setUp] = useState(false);

  const pick = (v: string) => {
    setInner(v);
    onChange?.(v);
    setOpen(false);
    trigger.current?.focus();
  };

  // Close on outside press; flip above when the list would be clipped.
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    const r = trigger.current?.getBoundingClientRect();
    let clip = window.innerHeight;
    for (let el = root.current?.parentElement; el; el = el.parentElement) {
      if (getComputedStyle(el).overflowY !== "visible") {
        clip = Math.min(clip, el.getBoundingClientRect().bottom);
        break;
      }
    }
    setUp(!!r && clip - r.bottom < options.length * 44 + 24 && r.top > clip - r.bottom);
    requestAnimationFrame(() => list.current?.focus());
    return () => document.removeEventListener("pointerdown", outside);
  }, [open, options.length]);

  const tone = toneStyle(current.tone, variant);
  const spring = { type: "spring" as const, stiffness: 420, damping: 34 - bounce * 0.2 };
  const pill = cn(
    "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border font-medium",
    size === "sm" ? "h-6 px-2 text-[11px]" : "h-7 px-2.5 text-xs",
  );
  const text = (
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.span
        key={current.value}
        initial={{ opacity: 0, y: 6, filter: "blur(2px)" }}
        animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
        exit={{ opacity: 0, y: -6, filter: "blur(2px)" }}
        transition={{ duration: 0.18 }}
      >
        {current.label}
      </motion.span>
    </AnimatePresence>
  );

  if (!interactive)
    return (
      <span className={cn(pill, className)} style={{ backgroundColor: tone.backgroundColor, color: tone.color, borderColor: tone.borderColor }}>
        <Dot color={tone.dot} live={pulse && !!current.live} />
        {current.label}
      </span>
    );

  const onListKey = (e: ReactKeyboardEvent) => {
    const n = options.length;
    if (e.key === "ArrowDown") setActive((a) => (a + 1) % n);
    else if (e.key === "ArrowUp") setActive((a) => (a - 1 + n) % n);
    else if (e.key === "Home") setActive(0);
    else if (e.key === "End") setActive(n - 1);
    else if (e.key === "Enter" || e.key === " ") pick(options[active].value);
    else if (e.key === "Escape" || e.key === "Tab") {
      setOpen(false);
      if (e.key === "Escape") trigger.current?.focus();
      return;
    } else if (e.key.length === 1) {
      const i = options.findIndex((o, k) => k > active && o.label.toLowerCase().startsWith(e.key.toLowerCase()));
      const j = i >= 0 ? i : options.findIndex((o) => o.label.toLowerCase().startsWith(e.key.toLowerCase()));
      if (j >= 0) setActive(j);
      return;
    } else return;
    e.preventDefault();
  };

  return (
    <div ref={root} className={cn("relative inline-flex", className)}>
      <motion.button
        ref={trigger}
        type="button"
        layout
        transition={{ layout: spring }}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${id}-list` : undefined}
        aria-label={`${label}: ${current.label}. Change`}
        onClick={() => {
          setActive(Math.max(0, options.indexOf(current)));
          setOpen((o) => !o);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setActive(Math.max(0, options.indexOf(current)));
            setOpen(true);
          }
        }}
        whileTap={{ scale: 0.94 }}
        animate={{ backgroundColor: tone.backgroundColor, color: tone.color, borderColor: tone.borderColor }}
        className={cn(pill, "relative cursor-pointer select-none outline-none before:absolute before:-inset-2 before:content-[''] focus-visible:ring-[3px] focus-visible:ring-ring/50")}
      >
        <Dot color={tone.dot} live={pulse && !!current.live} />
        <motion.span layout="position" className="relative inline-flex overflow-hidden">{text}</motion.span>
        <motion.span layout="position" animate={{ rotate: open ? 180 : 0 }} className="-me-0.5 inline-flex opacity-70">
          <ChevronDown className="size-3" />
        </motion.span>
      </motion.button>
      <AnimatePresence>
        {open && (
          <motion.ul
            ref={list}
            id={`${id}-list`}
            role="listbox"
            tabIndex={-1}
            aria-label={label}
            aria-activedescendant={`${id}-opt-${active}`}
            onKeyDown={onListKey}
            initial={{ opacity: 0, scale: 0.96, y: up ? 6 : -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.12 } }}
            transition={{ type: "spring", stiffness: 520, damping: 34 }}
            className={cn(
              "absolute start-0 z-30 w-60 rounded-xl border bg-popover p-1 text-popover-foreground shadow-raised outline-none",
              up ? "bottom-full mb-1.5 origin-bottom" : "top-full mt-1.5 origin-top",
            )}
          >
            {options.map((o, i) => {
              const t = toneStyle(o.tone, "soft");
              const selected = o.value === current.value;
              return (
                <li
                  key={o.value}
                  id={`${id}-opt-${i}`}
                  role="option"
                  aria-selected={selected}
                  onPointerMove={() => setActive(i)}
                  onClick={() => pick(o.value)}
                  className="relative flex min-h-10 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-1.5"
                >
                  {active === i && <motion.span layoutId={`${id}-hl`} className="absolute inset-0 rounded-lg bg-muted" transition={{ type: "spring", stiffness: 600, damping: 40 }} />}
                  <span className="relative"><Dot color={t.dot} live={pulse && !!o.live} /></span>
                  <span className="relative min-w-0 flex-1">
                    <span className="block text-sm font-medium" style={{ color: t.color }}>{o.label}</span>
                    {o.description && <span className="block truncate text-xs text-muted-foreground">{o.description}</span>}
                  </span>
                  {selected && <Check className="relative size-4 shrink-0 text-foreground" aria-hidden />}
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}

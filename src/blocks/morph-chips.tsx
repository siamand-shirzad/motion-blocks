// Morph chips: a word typed in the field becomes a chip. On Enter the text
// lifts out of the field and lands in the row (one shared layout id), and
// the other chips make room on the same spring. Backspace on an empty field
// removes the last chip; each chip has its own remove button.
// Duplicates are refused and announced. The field is a real input, chips are
// a list, and a polite live region says what was added or removed.

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion, type Transition } from "motion/react";
import { X } from "lucide-react";

import { cn } from "@/lib/cn";

export type MorphChip = { id: string; label: string };

export type MorphChipsProps = {
  defaultChips?: MorphChip[];
  placeholder?: string;
  /** How lively a new chip lands, 0 (none) to 100. */
  bounce?: number;
  onChange?: (chips: MorphChip[]) => void;
  className?: string;
};

const CHIP = "inline-flex h-7 items-center gap-1 rounded-full bg-foreground px-2.5 text-xs font-medium text-background";

export function MorphChips({
  defaultChips = [
    { id: "keyboard", label: "Keyboard" },
    { id: "motion", label: "Reduced motion" },
  ],
  placeholder = "Add a topic",
  bounce = 30,
  onChange,
  className,
}: MorphChipsProps) {
  const reduced = useReducedMotion();
  const [chips, setChips] = useState<MorphChip[]>(defaultChips);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState<MorphChip | null>(null);
  const [msg, setMsg] = useState("");
  const spring: Transition = reduced ? { duration: 0 } : { type: "spring", stiffness: 460, damping: Math.max(16, 34 - bounce * 0.16) };
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const skipNotify = useRef(true);

  // The typed word paints once inside the field, then the next frame carries it into the row.
  useEffect(() => {
    if (!pending) return;
    const next = pending;
    const raf = requestAnimationFrame(() => {
      setChips((cs) => (cs.some((c) => c.id === next.id) ? cs : [...cs, next]));
      setPending((p) => (p?.id === next.id ? null : p));
    });
    return () => cancelAnimationFrame(raf);
  }, [pending]);

  useEffect(() => {
    if (skipNotify.current) {
      skipNotify.current = false;
      return;
    }
    onChangeRef.current?.(chips);
  }, [chips]);

  const commit = () => {
    const label = draft.trim().replace(/\s+/g, " ").slice(0, 32);
    if (!label || pending) return;
    if (chips.some((c) => c.label.toLowerCase() === label.toLowerCase())) {
      setMsg(`${label} is already there`);
      return;
    }
    setDraft("");
    setPending({ id: `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, label });
    setMsg(`Added ${label}`);
  };
  const remove = (id: string) => {
    const chip = chips.find((c) => c.id === id);
    setChips((cs) => cs.filter((c) => c.id !== id));
    if (chip) setMsg(`Removed ${chip.label}`);
  };

  return (
    <LayoutGroup id="morph-chips">
      <div className={cn("w-full max-w-sm", className)}>
        <div className="flex min-h-9 flex-wrap gap-1.5">
          <AnimatePresence initial={false}>
            {chips.map((chip) => (
              <motion.span key={chip.id} layout layoutId={chip.id} style={{ borderRadius: 999 }} transition={spring} exit={{ opacity: 0, scale: 0.85 }} className={CHIP}>
                {chip.label}
                <button
                  type="button"
                  aria-label={`Remove ${chip.label}`}
                  onClick={() => remove(chip.id)}
                  className="flex size-4 items-center justify-center rounded-full text-background/70 hover:bg-background/15 hover:text-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-background/60"
                >
                  <X className="size-3" />
                </button>
              </motion.span>
            ))}
          </AnimatePresence>
        </div>
        <label className="relative mt-2 flex h-11 items-center rounded-xl border bg-card px-3 shadow-card focus-within:ring-[3px] focus-within:ring-ring/40">
          {pending && (
            <motion.span layoutId={pending.id} style={{ borderRadius: 999 }} transition={spring} className={cn(CHIP, "pointer-events-none absolute start-3")}>
              {pending.label}
            </motion.span>
          )}
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commit();
              } else if (e.key === "Backspace" && !draft && chips.length) {
                e.preventDefault();
                remove(chips[chips.length - 1]!.id);
              }
            }}
            placeholder={pending ? "" : placeholder}
            aria-label={placeholder}
            className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
        </label>
        <p className="mt-1.5 text-[11px] text-muted-foreground">Enter adds a chip. Backspace on an empty field removes the last one.</p>
        <p role="status" className="sr-only">{msg}</p>
      </div>
    </LayoutGroup>
  );
}

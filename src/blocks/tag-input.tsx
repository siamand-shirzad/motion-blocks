// Tag input: a field that turns what you type into chips. Enter, comma or
// Tab commits a tag, which pops into place while the others make room; paste
// a comma-separated list to add several at once. Backspace in an empty field
// first highlights the last chip, a second Backspace removes it. Typing a tag
// that already exists makes the existing chip shake instead of adding a copy.
// Chips have their own remove buttons; the field is an ordinary <input>
// whose description says how many tags there are. Once `max` is reached
// new tags are refused but Backspace still works. Logical spacing for RTL.

import { useEffect, useId, useRef, useState, type Ref } from "react";
import { AnimatePresence, motion, useAnimationControls } from "motion/react";
import { X } from "lucide-react";

import { cn } from "@/lib/cn";

export type TagInputProps = {
  value?: string[];
  defaultValue?: string[];
  onChange?: (tags: string[]) => void;
  /** Most tags allowed; the field hides once full. */
  max?: number;
  /** How lively chips pop in, 0 (none) to 100. */
  bounce?: number;
  /** Corner radius of the chips in px. */
  corner?: number;
  placeholder?: string;
  label?: string;
  className?: string;
};

// AnimatePresence's popLayout needs the ref on the outer DOM node.
function Chip({ ref, text, armed, nudge, corner, bounce, onRemove }: { ref?: Ref<HTMLSpanElement>; text: string; armed: boolean; nudge: number; corner: number; bounce: number; onRemove: () => void }) {
  const controls = useAnimationControls();
  useEffect(() => {
    if (nudge > 0) void controls.start({ x: [0, -5, 5, -3, 3, 0], transition: { duration: 0.36 } });
  }, [nudge, controls]);
  return (
    <motion.span
      ref={ref}
      layout
      initial={{ scale: 0.5, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      exit={{ scale: 0.5, opacity: 0, transition: { duration: 0.14 } }}
      transition={{ type: "spring", stiffness: 520, damping: 34 - bounce * 0.2 }}
      className="inline-flex"
    >
      <motion.span
        animate={controls}
        style={{ borderRadius: corner }}
        className={cn(
          "inline-flex h-7 items-center gap-0.5 ps-2.5 pe-0.5 text-sm font-medium transition-colors",
          armed ? "bg-destructive/15 text-destructive" : "bg-accent text-accent-foreground",
        )}
      >
        {text}
        <button
          type="button"
          aria-label={`Remove ${text}`}
          onClick={onRemove}
          style={{ borderRadius: Math.max(0, corner - 3) }}
          className="relative flex size-6 items-center justify-center opacity-70 transition-opacity outline-none after:absolute after:-inset-2 hover:opacity-100 focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <X className="size-3.5" />
        </button>
      </motion.span>
    </motion.span>
  );
}

export function TagInput({
  value: controlled,
  defaultValue = [],
  onChange,
  max = 8,
  bounce = 45,
  corner = 8,
  placeholder = "Add a tag…",
  label = "Tags",
  className,
}: TagInputProps) {
  const hintId = useId();
  const [inner, setInner] = useState(defaultValue);
  const tags = controlled ?? inner;
  const [draft, setDraft] = useState("");
  const [armed, setArmed] = useState(false);
  const [nudges, setNudges] = useState<Record<string, number>>({});
  const input = useRef<HTMLInputElement>(null);
  const full = tags.length >= max;

  const commit = (next: string[]) => {
    setInner(next);
    onChange?.(next);
  };
  const add = (raw: string) => {
    const parts = raw.split(",").map((p) => p.trim().replace(/\s+/g, " ")).filter(Boolean);
    if (parts.length === 0) return;
    const next = [...tags];
    for (const p of parts) {
      const existing = next.find((t) => t.toLowerCase() === p.toLowerCase());
      if (existing) setNudges((n) => ({ ...n, [existing]: (n[existing] ?? 0) + 1 }));
      else if (next.length < max) next.push(p);
    }
    if (next.length !== tags.length) commit(next);
    setDraft("");
  };
  const remove = (tag: string) => {
    commit(tags.filter((t) => t !== tag));
    setArmed(false);
    input.current?.focus();
  };

  return (
    <div
      className={cn(
        "flex min-h-11 w-full max-w-sm cursor-text flex-wrap items-center gap-1.5 rounded-xl border bg-card px-2 py-1.5 shadow-card transition-shadow focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/30",
        className,
      )}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) {
          e.preventDefault();
          input.current?.focus();
        }
      }}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        {tags.map((t, i) => (
          <Chip key={t} text={t} armed={armed && i === tags.length - 1} nudge={nudges[t] ?? 0} corner={corner} bounce={bounce} onRemove={() => remove(t)} />
        ))}
      </AnimatePresence>
      <motion.input
        layout="position"
        ref={input}
        aria-label={label}
        aria-describedby={hintId}
        value={draft}
        placeholder={full ? `Limit of ${max} reached` : tags.length ? "" : placeholder}
        onChange={(e) => {
          setArmed(false);
          if (e.target.value.includes(",")) add(e.target.value);
          else setDraft(e.target.value);
        }}
        onPaste={(e) => {
          const text = e.clipboardData.getData("text");
          if (text.includes(",")) {
            e.preventDefault();
            add(draft + text);
          }
        }}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || (e.key === "Tab" && draft.trim())) && !e.nativeEvent.isComposing) {
            if (!draft.trim()) return;
            e.preventDefault();
            add(draft);
          } else if (e.key === "Backspace" && draft === "" && tags.length) {
            e.preventDefault();
            if (armed) remove(tags[tags.length - 1]);
            else setArmed(true);
          } else if (e.key === "Escape") setArmed(false);
        }}
        onBlur={() => {
          setArmed(false);
          if (draft.trim()) add(draft);
        }}
        className="h-7 min-w-24 flex-1 bg-transparent px-1 text-sm outline-none placeholder:text-muted-foreground"
      />
      <span id={hintId} className="sr-only">
        {tags.length} of {max} tags. Press Enter or comma to add, Backspace twice to remove the last.
      </span>
    </div>
  );
}

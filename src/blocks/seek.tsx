// Expanding search: a search that rests as one round icon and opens into a
// field as one object, its width settling on a spring. While the pointer is
// over it, it leans slightly toward the cursor (`give`), like something soft
// on a table. It stays open while it holds text; Escape clears and folds it,
// and leaving an empty field folds it back into the icon. The icon is a real
// <button> with aria-expanded, and the field is an ordinary type="search"
// input. It grows toward the inline end, so it opens leftward in RTL.

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, motion, useReducedMotion, useSpring } from "motion/react";
import { Search, X } from "lucide-react";

import { cn } from "@/lib/cn";

export type ExpandingSearchProps = {
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  /** Open width in px. */
  width?: number;
  /** How far it leans toward the cursor, 0 (rigid) to 100. */
  give?: number;
  /** How lively it opens and closes, 0 (none) to 100. */
  bounce?: number;
  label?: string;
  className?: string;
};

const SIZE = 44;

export function ExpandingSearch({
  value: controlled,
  defaultValue = "",
  onChange,
  placeholder = "Search…",
  width = 260,
  give = 40,
  bounce = 30,
  label = "Search",
  className,
}: ExpandingSearchProps) {
  const [inner, setInner] = useState(defaultValue);
  const value = controlled ?? inner;
  const change = (v: string) => {
    setInner(v);
    onChange?.(v);
  };
  const [openState, setOpen] = useState(false);
  const open = openState || value !== "";
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (openState) input.current?.focus();
  }, [openState]);

  // The lean: a fraction of the cursor's offset from the centre, on a soft spring.
  const reduce = useReducedMotion();
  const lean = { stiffness: 220, damping: 18 };
  const x = useSpring(0, lean);
  const y = useSpring(0, lean);
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (reduce || e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    const k = (give / 100) * 0.12;
    x.set((e.clientX - (r.left + r.width / 2)) * k);
    y.set((e.clientY - (r.top + r.height / 2)) * k * 1.6);
  };
  const settle = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <motion.div
      data-open={open || undefined}
      initial={false}
      animate={{ width: open ? width : SIZE }}
      transition={{ type: "spring", stiffness: 420, damping: 36 - bounce * 0.2 }}
      style={{ x, y }}
      onPointerMove={onPointerMove}
      onPointerLeave={settle}
      className={cn(
        "relative flex h-11 max-w-full shrink-0 items-center overflow-hidden rounded-full border bg-card shadow-card transition-shadow focus-within:shadow-raised focus-within:ring-[3px] focus-within:ring-ring/40",
        className,
      )}
    >
      <motion.button
        type="button"
        aria-label={label}
        aria-expanded={open}
        tabIndex={open ? -1 : 0}
        onClick={() => setOpen(true)}
        whileTap={{ scale: 0.88 }}
        className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <motion.span animate={{ rotate: open ? 90 : 0, scale: open ? 0.9 : 1 }} transition={{ type: "spring", stiffness: 400, damping: 22 }}>
          <Search className="size-4" />
        </motion.span>
      </motion.button>
      <input
        ref={input}
        type="search"
        aria-label={label}
        tabIndex={open ? 0 : -1}
        value={value}
        placeholder={placeholder}
        onChange={(e) => change(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Escape") return;
          change("");
          setOpen(false);
          e.currentTarget.blur();
        }}
        onBlur={() => {
          if (value === "") setOpen(false);
        }}
        className={cn("h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden", !open && "pointer-events-none")}
      />
      <AnimatePresence>
        {value !== "" && (
          <motion.button
            type="button"
            aria-label="Clear search"
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.4, opacity: 0 }}
            transition={{ type: "spring", stiffness: 520, damping: 28 }}
            onClick={() => {
              change("");
              input.current?.focus();
            }}
            className="me-0.5 flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <X className="size-4" />
          </motion.button>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

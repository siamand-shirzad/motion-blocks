// Morph search FAB: a floating circular search button that reshapes into an
// expandable search capsule on a single shared spring. As the visitor types,
// matching suggestions glide open beneath the same continuous surface.
// Accessibility: the trigger is a real button, the search field is a labelled
// input with Escape to collapse and ArrowUp / ArrowDown to move through matches,
// and closing returns focus to the trigger. Logical spacing mirrors in RTL.

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion, type Transition } from "motion/react";
import { ArrowUpRight, Search, X } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

export type MorphSearchItem = {
  id: string;
  label: string;
  group?: string;
};

export type MorphSearchFabProps = {
  items?: MorphSearchItem[];
  placeholder?: string;
  onSelect?: (item: MorphSearchItem) => void;
  /** Spring liveliness, 0 (calm) to 100 (bouncy). */
  bounce?: number;
  /** Corner radius in px when expanded. */
  corner?: number;
  /** Show matching suggestions inside the morphed surface. */
  showSuggestions?: boolean;
  sound?: boolean;
  className?: string;
};

const SEED_ITEMS: MorphSearchItem[] = [
  { id: "s1", label: "Design tokens", group: "System" },
  { id: "s2", label: "Motion springs", group: "Motion" },
  { id: "s3", label: "Keyboard shortcuts", group: "Access" },
  { id: "s4", label: "Swipe gestures", group: "Touch" },
  { id: "s5", label: "Dark mode palette", group: "System" },
  { id: "s6", label: "RTL layout guide", group: "Access" },
];

export function MorphSearchFab({
  items = SEED_ITEMS,
  placeholder = "Search docs, tokens, blocks…",
  onSelect,
  bounce = 28,
  corner = 24,
  showSuggestions = true,
  sound = true,
  className,
}: MorphSearchFabProps) {
  const reduced = useReducedMotion();
  const groupId = useId();
  const listId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [lastPicked, setLastPicked] = useState<string | null>(null);

  const spring: Transition = reduced
    ? { duration: 0.08 }
    : { type: "spring", stiffness: 420 + bounce * 1.4, damping: Math.max(18, 34 - bounce * 0.16) };

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 4);
    return items.filter(
      (item) => item.label.toLowerCase().includes(q) || (item.group?.toLowerCase().includes(q) ?? false),
    );
  }, [items, query]);

  useEffect(() => {
    setActive(0);
  }, [query]);

  useEffect(() => {
    if (open) {
      const id = window.setTimeout(() => inputRef.current?.focus(), reduced ? 0 : 80);
      return () => window.clearTimeout(id);
    }
  }, [open, reduced]);

  const close = (restoreFocus = true) => {
    setOpen(false);
    setQuery("");
    if (sound) playSound("close");
    if (restoreFocus) window.setTimeout(() => triggerRef.current?.focus(), 0);
  };

  const openSearch = () => {
    setOpen(true);
    if (sound) playSound("open");
  };

  const pick = (item: MorphSearchItem) => {
    setLastPicked(item.label);
    onSelect?.(item);
    if (sound) playSound("select");
    close(true);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      close(true);
    } else if (event.key === "ArrowDown" && showSuggestions && matches.length) {
      event.preventDefault();
      setActive((current) => (current + 1) % matches.length);
      if (sound) playSound("tick", (active + 1) / Math.max(1, matches.length));
    } else if (event.key === "ArrowUp" && showSuggestions && matches.length) {
      event.preventDefault();
      setActive((current) => (current - 1 + matches.length) % matches.length);
      if (sound) playSound("tick", Math.max(0, active - 1) / Math.max(1, matches.length));
    } else if (event.key === "Enter" && showSuggestions && matches[active]) {
      event.preventDefault();
      pick(matches[active]);
    }
  };

  return (
    <div className={cn("flex min-h-[14rem] w-full max-w-sm flex-col items-center justify-center gap-3", className)}>
      <LayoutGroup id={groupId}>
        <motion.div
          layout
          transition={spring}
          style={{ borderRadius: open ? corner : 9999 }}
          className={cn(
            "relative overflow-hidden border bg-card text-card-foreground shadow-raised",
            open ? "w-full" : "size-12",
          )}
        >
          {!open ? (
            <button
              ref={triggerRef}
              type="button"
              onClick={openSearch}
              aria-label="Open search"
              aria-expanded={false}
              className="flex size-12 items-center justify-center rounded-full text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <motion.span layoutId={`${groupId}-icon`} transition={spring} className="flex">
                <Search className="size-5" />
              </motion.span>
            </button>
          ) : (
            <div className="flex flex-col">
              <div className="flex h-12 items-center gap-2 px-3">
                <motion.span layoutId={`${groupId}-icon`} transition={spring} className="flex shrink-0 text-muted-foreground">
                  <Search className="size-4" />
                </motion.span>
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={onKeyDown}
                  placeholder={placeholder}
                  aria-label="Search items"
                  aria-controls={showSuggestions ? listId : undefined}
                  aria-expanded={showSuggestions}
                  role="combobox"
                  aria-autocomplete="list"
                  className="h-9 min-w-0 flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
                />
                {query ? (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      inputRef.current?.focus();
                      if (sound) playSound("click");
                    }}
                    aria-label="Clear search"
                    className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  >
                    <X className="size-3.5" />
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => close(true)}
                  aria-label="Close search"
                  className="flex h-8 shrink-0 items-center rounded-full px-2.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  Esc
                </button>
              </div>

              <AnimatePresence initial={false}>
                {showSuggestions ? (
                  <motion.ul
                    id={listId}
                    role="listbox"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={spring}
                    className="overflow-hidden border-t"
                  >
                    {matches.length ? (
                      matches.map((item, index) => (
                        <li key={item.id} role="option" aria-selected={index === active}>
                          <button
                            type="button"
                            onMouseEnter={() => setActive(index)}
                            onClick={() => pick(item)}
                            className={cn(
                              "flex h-10 w-full items-center justify-between gap-2 px-3 text-start text-sm transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                              index === active ? "bg-muted text-foreground" : "text-foreground/90 hover:bg-muted/60",
                            )}
                          >
                            <span className="truncate font-medium">{item.label}</span>
                            <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
                              {item.group ? <span>{item.group}</span> : null}
                              <ArrowUpRight className="size-3.5 rtl:-scale-x-100" />
                            </span>
                          </button>
                        </li>
                      ))
                    ) : (
                      <li className="px-3 py-4 text-center text-xs text-muted-foreground">No matches for “{query}”.</li>
                    )}
                  </motion.ul>
                ) : null}
              </AnimatePresence>
            </div>
          )}
        </motion.div>
      </LayoutGroup>

      <p aria-live="polite" className="min-h-4 text-xs text-muted-foreground">
        {lastPicked ? `Selected: ${lastPicked}` : open ? "Type to filter, Enter to open" : "Tap search to expand"}
      </p>
    </div>
  );
}

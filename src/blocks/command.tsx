// Command: an inline command palette. Type to filter; rows that stop matching
// fold away and the rest close ranks (layout animation), the list's height
// follows, and the letters you typed light up inside each result. The active
// row's highlight slides as you arrow through instead of jumping. Enter runs a
// command: its row pulses and a small confirmation rolls in at the bottom.
// Accessibility: the input is a role="combobox" with aria-expanded,
// aria-controls and aria-activedescendant; results are a role="listbox" of
// role="option" rows grouped with labels. ↑ ↓ Home End move, Enter runs,
// Escape clears the query.

import { useEffect, useId, useMemo, useRef, useState, type ComponentType } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CornerDownLeft, Search } from "lucide-react";

import { cn } from "@/lib/cn";

export type CommandItem = { id: string; label: string; group: string; icon?: ComponentType<{ className?: string }>; shortcut?: string; keywords?: string; onRun?: () => void };

export type CommandProps = {
  items?: CommandItem[];
  placeholder?: string;
  /** Rows visible before the list scrolls. */
  maxVisible?: number;
  /** Match letters in order anywhere (fuzzy) instead of a plain substring. */
  fuzzy?: boolean;
  /** How lively rows move, 0 (none) to 100. */
  bounce?: number;
  className?: string;
};

const ROW = 40;

/** Indices of the label's letters that match the query, or null for no match. */
function match(label: string, query: string, fuzzy: boolean): number[] | null {
  if (!query) return [];
  const l = label.toLowerCase();
  const q = query.toLowerCase().trim();
  if (!q) return [];
  if (!fuzzy) {
    const at = l.indexOf(q);
    return at < 0 ? null : Array.from({ length: q.length }, (_, k) => at + k);
  }
  const hits: number[] = [];
  let from = 0;
  for (const ch of q) {
    if (ch === " ") continue;
    const at = l.indexOf(ch, from);
    if (at < 0) return null;
    hits.push(at);
    from = at + 1;
  }
  return hits;
}

export function Command({ items = [], placeholder = "Type a command or search…", maxVisible = 3, fuzzy = true, bounce = 20, className }: CommandProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [ran, setRan] = useState<{ n: number; label: string } | null>(null);
  const [pulse, setPulse] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const results = useMemo(() => {
    const out: { item: CommandItem; hits: number[] }[] = [];
    for (const item of items) {
      const hits = match(item.label, query, fuzzy);
      const viaKeyword = hits === null && !!query.trim() && !!item.keywords?.toLowerCase().includes(query.trim().toLowerCase());
      if (hits !== null || viaKeyword) out.push({ item, hits: hits ?? [] });
    }
    return out;
  }, [items, query, fuzzy]);

  const groups = useMemo(() => {
    const map = new Map<string, { item: CommandItem; hits: number[]; index: number }[]>();
    results.forEach((r, index) => {
      const g = map.get(r.item.group) ?? [];
      g.push({ ...r, index });
      map.set(r.item.group, g);
    });
    return [...map.entries()];
  }, [results]);

  const safeActive = Math.min(active, Math.max(0, results.length - 1));
  const run = (i: number) => {
    const r = results[i];
    if (!r) return;
    r.item.onRun?.();
    setPulse(r.item.id);
    setRan((p) => ({ n: (p?.n ?? 0) + 1, label: r.item.label }));
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setPulse(null), 400);
  };

  // Keep the active row in view.
  useEffect(() => {
    const list = listRef.current;
    const row = list?.querySelector<HTMLElement>(`#${uid}-opt-${safeActive}`);
    if (!list || !row) return;
    const l = list.getBoundingClientRect();
    const r = row.getBoundingClientRect();
    if (r.top < l.top + 24) list.scrollTop -= l.top + 24 - r.top;
    else if (r.bottom > l.bottom) list.scrollTop += r.bottom - l.bottom + 6;
  }, [safeActive, uid]);

  const spring = { type: "spring", stiffness: 520, damping: 40 - bounce * 0.24 } as const;
  const listId = `${uid}-list`;

  return (
    <div className={cn("flex w-80 max-w-full flex-col overflow-hidden rounded-2xl border bg-popover text-popover-foreground shadow-raised", className)}>
      <div className="flex h-12 items-center gap-2.5 border-b px-3.5">
        <Search className="size-4 shrink-0 text-muted-foreground" />
        <input
          role="combobox"
          aria-expanded={results.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={results.length ? `${uid}-opt-${safeActive}` : undefined}
          aria-label="Command"
          value={query}
          placeholder={placeholder}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={(e) => {
            const last = results.length - 1;
            if (e.key === "ArrowDown") setActive(safeActive >= last ? 0 : safeActive + 1);
            else if (e.key === "ArrowUp") setActive(safeActive <= 0 ? last : safeActive - 1);
            else if (e.key === "Home" && e.ctrlKey) setActive(0);
            else if (e.key === "End" && e.ctrlKey) setActive(last);
            else if (e.key === "Enter") run(safeActive);
            else if (e.key === "Escape" && query) setQuery("");
            else return;
            e.preventDefault();
          }}
          className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
        <kbd className="hidden rounded-md border bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground sm:inline">esc</kbd>
      </div>

      <motion.div layout="size" transition={spring} className="relative overflow-hidden" style={{ maxHeight: maxVisible * ROW + 40 }}>
        <div ref={listRef} id={listId} role="listbox" aria-label="Results" className="overflow-y-auto p-1.5" style={{ maxHeight: maxVisible * ROW + 40 }}>
          <AnimatePresence initial={false} mode="popLayout">
            {groups.map(([group, rows]) => (
              <motion.div key={group} role="group" aria-label={group} layout="position" transition={spring} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.1 } }}>
                <div className="px-2.5 pt-1.5 pb-1 text-[11px] font-medium text-muted-foreground">{group}</div>
                <AnimatePresence initial={false} mode="popLayout">
                  {rows.map(({ item, hits, index }) => {
                    const Icon = item.icon;
                    const on = index === safeActive;
                    return (
                      <motion.div
                        key={item.id}
                        id={`${uid}-opt-${index}`}
                        role="option"
                        aria-selected={on}
                        layout="position"
                        transition={spring}
                        initial={{ opacity: 0, scale: 0.97 }}
                        animate={{ opacity: 1, scale: pulse === item.id ? [1, 0.97, 1] : 1 }}
                        exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.1 } }}
                        onPointerMove={() => !on && setActive(index)}
                        onClick={() => run(index)}
                        className="relative flex cursor-pointer items-center gap-2.5 rounded-xl px-2.5 text-sm select-none"
                        style={{ height: ROW }}
                      >
                        {on && <motion.span layoutId={`${uid}-hl`} transition={spring} className="absolute inset-0 rounded-xl bg-accent" />}
                        {Icon && <Icon className={cn("relative size-4 shrink-0", on ? "text-accent-foreground" : "text-muted-foreground")} />}
                        <span className={cn("relative min-w-0 flex-1 truncate", on && "text-accent-foreground")}>
                          {[...item.label].map((ch, k) =>
                            hits.includes(k) ? (
                              <span key={k} className="font-semibold text-primary">
                                {ch}
                              </span>
                            ) : (
                              ch
                            ),
                          )}
                        </span>
                        {item.shortcut && <kbd className="relative rounded-md border bg-card px-1.5 py-0.5 font-sans text-[10px] text-muted-foreground">{item.shortcut}</kbd>}
                        {on && !item.shortcut && <CornerDownLeft className="relative size-3.5 text-muted-foreground" />}
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </motion.div>
            ))}
          </AnimatePresence>
          {results.length === 0 && (
            <motion.p initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="px-3 py-6 text-center text-sm text-muted-foreground">
              No results for “{query.trim()}”
            </motion.p>
          )}
        </div>
      </motion.div>

      <div className="flex h-9 items-center gap-2 border-t px-3.5 text-[11px] text-muted-foreground" aria-live="polite">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={ran?.n ?? 0}
            initial={{ y: 12, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -12, opacity: 0 }}
            transition={spring}
            className="truncate"
          >
            {ran ? (
              <>
                Ran <span className="font-medium text-foreground">{ran.label}</span>
              </>
            ) : (
              "↑ ↓ to move · Enter to run"
            )}
          </motion.span>
        </AnimatePresence>
        <span className="ms-auto tabular-nums">{results.length} results</span>
      </div>
    </div>
  );
}

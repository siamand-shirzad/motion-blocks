// Assignee picker: a multi-select popover for people, grouped by team. The
// trigger shows an overlapping avatar stack that springs as people are added or
// removed (with a "+N" chip past a limit). The popover has a search field that
// filters across groups as you type, selected people as removable chips, and
// a list with checkmarks.
//
// Keyboard: this is a combobox. Focus stays in the search field; Up / Down move
// the highlight (scrolling it into view), Enter or Space-less toggle with
// Enter, Backspace on an empty field removes the last chip, Escape closes and
// returns focus to the trigger. Outside clicks close it.

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, ChevronDown, Search, X } from "lucide-react";

import { cn } from "@/lib/cn";

export type Person = { id: string; name: string; group: string; role?: string };

export type AssigneePickerProps = {
  people?: Person[];
  value?: string[];
  defaultValue?: string[];
  onChange?: (ids: string[]) => void;
  /** Avatars shown in the stack before collapsing into +N. */
  maxStack?: number;
  /** Allow only one person. */
  single?: boolean;
  placeholder?: string;
  className?: string;
};

const TONES = ["bg-chart-1/25", "bg-chart-2/30", "bg-chart-3/30", "bg-chart-4/25", "bg-chart-5/25"];
const toneOf = (id: string) => TONES[Array.from(id).reduce((a, c) => a + c.charCodeAt(0), 0) % TONES.length];
const initials = (n: string) => n.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();

function Avatar({ person, size = 28, ring = true }: { person: Person; size?: number; ring?: boolean }) {
  return (
    <span
      title={person.name}
      style={{ width: size, height: size, fontSize: size * 0.38 }}
      className={cn("inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-foreground", toneOf(person.id), ring && "ring-2 ring-card")}
    >
      {initials(person.name)}
    </span>
  );
}

export function AssigneePicker({ people = [], value, defaultValue = [], onChange, maxStack = 3, single = false, placeholder = "Assign", className }: AssigneePickerProps) {
  const [inner, setInner] = useState(defaultValue);
  const selected = value ?? inner;
  const set = (next: string[]) => {
    setInner(next);
    onChange?.(next);
  };

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const uid = useId();

  const q = query.trim().toLowerCase();
  const filtered = useMemo(() => people.filter((p) => !q || `${p.name} ${p.group} ${p.role ?? ""}`.toLowerCase().includes(q)), [people, q]);
  const groups = useMemo(() => {
    const map = new Map<string, Person[]>();
    for (const p of filtered) map.set(p.group, [...(map.get(p.group) ?? []), p]);
    return [...map.entries()];
  }, [filtered]);
  // Flat order matches what is on screen, for keyboard navigation.
  const flat = groups.flatMap(([, ps]) => ps);

  useEffect(() => setCursor(0), [query, open]);
  useEffect(() => {
    list.current?.querySelector<HTMLElement>(`[data-index="${cursor}"]`)?.scrollIntoView({ block: "nearest" });
  }, [cursor]);
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", down);
    return () => document.removeEventListener("pointerdown", down);
  }, [open]);

  const toggle = (id: string) => {
    if (single) {
      set(selected.includes(id) ? [] : [id]);
      setOpen(false);
      trigger.current?.focus();
    } else set(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  };

  const chosen = selected.map((id) => people.find((p) => p.id === id)).filter((p): p is Person => !!p);
  const shown = chosen.slice(0, maxStack);

  return (
    <div ref={root} className={cn("relative inline-block", className)}>
      <button
        ref={trigger}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex h-11 items-center gap-2 rounded-xl border bg-card ps-2 pe-3 text-sm shadow-card transition-[background-color,transform] hover:bg-muted/50 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <span className="flex items-center ps-1">
          <AnimatePresence initial={false} mode="popLayout">
            {shown.map((p, i) => (
              <motion.span
                key={p.id}
                layout
                initial={{ scale: 0, x: -8 }}
                animate={{ scale: 1, x: 0 }}
                exit={{ scale: 0, opacity: 0 }}
                transition={{ type: "spring", stiffness: 500, damping: 30 }}
                className={i > 0 ? "-ms-2" : ""}
              >
                <Avatar person={p} />
              </motion.span>
            ))}
            {chosen.length > maxStack && (
              <motion.span key="more" layout initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} className="-ms-2 inline-flex size-7 items-center justify-center rounded-full bg-muted text-[11px] font-semibold ring-2 ring-card">
                +{chosen.length - maxStack}
              </motion.span>
            )}
          </AnimatePresence>
        </span>
        <span className={cn("truncate", chosen.length ? "text-foreground" : "text-muted-foreground")}>
          {chosen.length === 0 ? placeholder : chosen.length === 1 ? chosen[0].name : `${chosen.length} people`}
        </span>
        <ChevronDown className={cn("size-4 text-muted-foreground transition-transform duration-200", open && "rotate-180")} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 520, damping: 34 }}
            style={{ transformOrigin: "top" }}
            className="absolute start-0 top-full z-30 mt-1.5 w-72 overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-raised"
          >
            <div className="border-b p-2">
              {!single && chosen.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-1">
                  <AnimatePresence initial={false}>
                    {chosen.map((p) => (
                      <motion.span key={p.id} layout initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.8, opacity: 0 }} className="inline-flex h-7 items-center gap-1 rounded-full bg-accent ps-2 pe-0.5 text-xs font-medium text-accent-foreground">
                        {p.name.split(" ")[0]}
                        <button type="button" aria-label={`Remove ${p.name}`} onClick={() => toggle(p.id)} className="flex size-6 items-center justify-center rounded-full hover:bg-foreground/10 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                          <X className="size-3" />
                        </button>
                      </motion.span>
                    ))}
                  </AnimatePresence>
                </div>
              )}
              <div className="relative">
                <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  autoFocus
                  role="combobox"
                  aria-expanded
                  aria-controls={`${uid}-list`}
                  aria-activedescendant={flat[cursor] ? `${uid}-${flat[cursor].id}` : undefined}
                  aria-label="Search people"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search people or teams"
                  onKeyDown={(e) => {
                    if (e.key === "ArrowDown") (e.preventDefault(), setCursor((c) => Math.min(flat.length - 1, c + 1)));
                    else if (e.key === "ArrowUp") (e.preventDefault(), setCursor((c) => Math.max(0, c - 1)));
                    else if (e.key === "Enter" && flat[cursor]) (e.preventDefault(), toggle(flat[cursor].id));
                    else if (e.key === "Backspace" && !query && selected.length && !single) set(selected.slice(0, -1));
                    else if (e.key === "Escape") {
                      e.stopPropagation();
                      setOpen(false);
                      trigger.current?.focus();
                    }
                  }}
                  className="h-10 w-full rounded-lg border bg-background ps-8 pe-2 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                />
              </div>
            </div>
            <ul ref={list} id={`${uid}-list`} role="listbox" aria-multiselectable={!single} aria-label="People" className="max-h-60 overflow-y-auto p-1">
              {groups.map(([group, ps]) => (
                <li key={group} role="presentation">
                  <p className="px-2 pb-1 pt-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{group}</p>
                  <ul role="presentation">
                    {ps.map((p) => {
                      const index = flat.indexOf(p);
                      const on = selected.includes(p.id);
                      return (
                        <li
                          key={p.id}
                          id={`${uid}-${p.id}`}
                          role="option"
                          aria-selected={on}
                          data-index={index}
                          onMouseMove={() => setCursor(index)}
                          onPointerDown={(e) => e.preventDefault()}
                          onClick={() => toggle(p.id)}
                          className={cn("flex h-11 cursor-pointer items-center gap-2.5 rounded-lg px-2 text-sm", index === cursor && "bg-muted")}
                        >
                          <Avatar person={p} ring={false} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium leading-tight">{p.name}</span>
                            {p.role && <span className="block truncate text-[11px] text-muted-foreground">{p.role}</span>}
                          </span>
                          <span className={cn("flex size-5 items-center justify-center rounded-full border transition-colors", on ? "border-primary bg-primary text-primary-foreground" : "border-input")}>
                            {on && <Check className="size-3" strokeWidth={3} />}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </li>
              ))}
              {flat.length === 0 && <li role="presentation" className="px-3 py-6 text-center text-sm text-muted-foreground">No one matches "{query}"</li>}
            </ul>
            {!single && (
              <div className="flex items-center justify-between border-t px-3 py-2 text-xs text-muted-foreground">
                <span>{selected.length} selected</span>
                {selected.length > 0 && (
                  <button type="button" onClick={() => set([])} className="rounded-md px-1.5 py-1 font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                    Clear
                  </button>
                )}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

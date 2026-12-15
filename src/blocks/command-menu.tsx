// Command menu: the ⌘K palette of an app. Press the search button or ⌘K /
// Ctrl+K anywhere and a dialog drops in with a search field and grouped
// results (pages, create actions, customers, recent documents). Matching is
// fuzzy: letters must appear in order, and word starts and prefixes rank
// first; matched letters are bolded. With an empty field it shows what you ran
// recently. The highlight glides between results and the list scrolls to
// keep it in view. When nothing matches, a fallback offers to search
// customers for the text.
// It is a modal dialog: focus moves into the field, Tab is trapped inside,
// Escape or a press on the backdrop closes it and focus returns to where it
// was; page scroll is locked while it is open (unless `contained`). The field
// is a combobox with aria-activedescendant; ArrowUp/Down (wrapping),
// Home/End and Enter work as expected.

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Boxes, CornerDownLeft, FilePen, FileText, LayoutDashboard, Receipt, Search, Settings, Truck, UserPlus, Users, Wallet } from "lucide-react";

import { cn } from "@/lib/cn";

export type CommandItem = {
  id: string;
  label: string;
  group: string;
  icon?: ReactNode;
  /** Extra words that should find this item. */
  keywords?: string;
  /** Shown at the inline end: a shortcut or a short detail. */
  hint?: string;
  onSelect?: () => void;
};

export type CommandMenuProps = {
  items?: CommandItem[];
  /** Letter used with ⌘ / Ctrl to open; empty to disable. */
  shortcut?: string;
  placeholder?: string;
  /** Called with every item that runs (after its own onSelect). */
  onRun?: (item: CommandItem) => void;
  /** Fill the nearest positioned ancestor instead of the viewport (for previews). */
  contained?: boolean;
  showRecent?: boolean;
  /** Spring overshoot of the panel, 0–100. */
  bounce?: number;
  className?: string;
};

export const SAMPLE_COMMANDS: CommandItem[] = [
  { id: "dash", label: "Dashboard", group: "Go to", icon: <LayoutDashboard />, hint: "G D" },
  { id: "invoices", label: "Invoices", group: "Go to", icon: <FileText />, keywords: "sales bills", hint: "G I" },
  { id: "stock", label: "Stock on hand", group: "Go to", icon: <Boxes />, keywords: "inventory warehouse" },
  { id: "payments", label: "Payments received", group: "Go to", icon: <Wallet />, keywords: "receipts cash" },
  { id: "settings", label: "Settings", group: "Go to", icon: <Settings />, keywords: "preferences" },
  { id: "new-quote", label: "New quote", group: "Create", icon: <FilePen />, keywords: "proforma estimate", hint: "N Q" },
  { id: "new-invoice", label: "New invoice", group: "Create", icon: <Receipt />, hint: "N I" },
  { id: "new-issue", label: "New goods issue", group: "Create", icon: <Truck />, keywords: "delivery dispatch" },
  { id: "new-customer", label: "New customer", group: "Create", icon: <UserPlus />, keywords: "party client" },
  { id: "c-northwind", label: "Northwind Builders", group: "Customers", icon: <Users />, hint: "Owes $12,480" },
  { id: "c-harbor", label: "Harbor Interiors", group: "Customers", icon: <Users />, hint: "Settled" },
  { id: "c-atlas", label: "Atlas Drywall Co.", group: "Customers", icon: <Users />, hint: "Owes $860" },
  { id: "d-2048", label: "INV-2048 · Northwind Builders", group: "Documents", icon: <FileText />, hint: "$12,480.00" },
  { id: "d-1042", label: "Q-1042 · Summit Ceilings", group: "Documents", icon: <FilePen />, hint: "$5,730.25" },
];

/** Fuzzy score: letters in order; word starts, runs and prefixes score higher. Returns matched indexes. */
function score(text: string, query: string): { score: number; hits: number[] } | null {
  const t = text.toLowerCase(), q = query.toLowerCase().replace(/\s+/g, "");
  if (!q) return { score: 0, hits: [] };
  const hits: number[] = [];
  let s = 0, from = 0, prev = -2;
  for (const ch of q) {
    // Prefer the next word start that holds this letter, else the next occurrence.
    let at = -1;
    for (let i = from; i < t.length; i++) if (t[i] === ch && (i === 0 || /[\s\-·.]/.test(t[i - 1]))) { at = i; break; }
    if (at < 0 || (prev >= 0 && t.indexOf(ch, from) === prev + 1)) at = t.indexOf(ch, from);
    if (at < 0) return null;
    s += at === 0 ? 8 : /[\s\-·.]/.test(t[at - 1] ?? "") ? 5 : at === prev + 1 ? 3 : 1;
    hits.push(at);
    prev = at;
    from = at + 1;
  }
  return { score: s - t.length * 0.02, hits };
}

function Marked({ text, hits }: { text: string; hits: number[] }) {
  if (!hits.length) return <>{text}</>;
  const set = new Set(hits);
  return <>{[...text].map((c, i) => (set.has(i) ? <mark key={i} className="bg-transparent font-semibold text-foreground">{c}</mark> : <span key={i}>{c}</span>))}</>;
}

export function CommandMenu({
  items = SAMPLE_COMMANDS,
  shortcut = "k",
  placeholder = "Search pages, actions, customers…",
  onRun,
  contained = false,
  showRecent = true,
  bounce = 20,
  className,
}: CommandMenuProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [recent, setRecent] = useState<string[]>(["new-invoice", "c-northwind"]);
  const input = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const restore = useRef<HTMLElement | null>(null);
  const id = useId();
  const [mac, setMac] = useState(true);
  useEffect(() => setMac(/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)), []);

  // ⌘K / Ctrl+K toggles from anywhere.
  useEffect(() => {
    if (!shortcut) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === shortcut.toLowerCase()) {
        e.preventDefault();
        setOpen((o) => {
          if (!o) restore.current = document.activeElement as HTMLElement;
          return !o;
        });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shortcut]);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActive(0);
    requestAnimationFrame(() => input.current?.focus());
    const prev = document.body.style.overflow;
    if (!contained) document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
      restore.current?.focus?.();
    };
  }, [open, contained]);

  const groups = useMemo(() => {
    const q = query.trim();
    let rows: { item: CommandItem; hits: number[]; score: number }[];
    if (!q) {
      const rec = showRecent ? recent.map((r) => items.find((i) => i.id === r)).filter((i): i is CommandItem => !!i).map((item) => ({ item: { ...item, group: "Recent" }, hits: [], score: 0 })) : [];
      rows = [...rec, ...items.filter((i) => i.group !== "Customers" && i.group !== "Documents").map((item) => ({ item, hits: [], score: 0 }))];
    } else {
      rows = items
        .map((item) => {
          const m = score(item.label, q) ?? (item.keywords && score(item.keywords, q) ? { score: score(item.keywords, q)!.score - 2, hits: [] } : null);
          return m ? { item, ...m } : null;
        })
        .filter((r): r is NonNullable<typeof r> => !!r)
        .sort((a, b) => b.score - a.score);
    }
    const out = new Map<string, typeof rows>();
    for (const r of rows) out.set(r.item.group, [...(out.get(r.item.group) ?? []), r]);
    return [...out.entries()];
  }, [items, query, recent, showRecent]);
  const flat = groups.flatMap(([, rows]) => rows);
  const fallback: CommandItem | null = query.trim() && !flat.length ? { id: "search", label: `Search customers for “${query.trim()}”`, group: "Search", icon: <Search /> } : null;
  const options = fallback ? [{ item: fallback, hits: [], score: 0 }] : flat;

  useEffect(() => setActive(0), [query]);
  useEffect(() => {
    list.current?.querySelector(`#${CSS.escape(`${id}-o-${active}`)}`)?.scrollIntoView({ block: "nearest" });
  }, [active, id]);

  const run = (item: CommandItem) => {
    item.onSelect?.();
    onRun?.(item);
    if (item.id !== "search") setRecent((r) => [item.id, ...r.filter((x) => x !== item.id)].slice(0, 3));
    setOpen(false);
  };

  const trap = (e: React.KeyboardEvent) => {
    if (e.key !== "Tab" || !panel.current) return;
    const f = panel.current.querySelectorAll<HTMLElement>("input,button:not([disabled]),[tabindex='0']");
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  let index = -1;
  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          restore.current = e.currentTarget;
          setOpen(true);
        }}
        aria-haspopup="dialog"
        className={cn("flex h-10 w-72 max-w-full items-center gap-2.5 rounded-xl border bg-card px-3 text-sm text-muted-foreground shadow-card outline-none transition-colors hover:bg-muted/50 hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50", className)}
      >
        <Search className="size-4 shrink-0" aria-hidden />
        <span className="flex-1 truncate text-start">Search or jump to…</span>
        {shortcut && (
          <kbd dir="ltr" className="rounded-md border bg-muted px-1.5 font-sans text-[11px] font-medium leading-5">
            {mac ? "⌘" : "Ctrl "}
            {shortcut.toUpperCase()}
          </kbd>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <div className={cn("z-50 flex items-start justify-center p-3 pt-[8vh]", contained ? "absolute inset-0 pt-6" : "fixed inset-0")}>
            <motion.div
              aria-hidden
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setOpen(false)}
              className="absolute inset-0 bg-[color-mix(in_oklab,var(--foreground)_28%,transparent)] backdrop-blur-[2px]"
            />
            <motion.div
              ref={panel}
              role="dialog"
              aria-modal="true"
              aria-label="Command menu"
              initial={{ opacity: 0, scale: 0.97, y: -10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: -6, transition: { duration: 0.13 } }}
              transition={{ type: "spring", stiffness: 520, damping: 36 - bounce * 0.2 }}
              onKeyDown={(e) => {
                trap(e);
                if (e.key === "Escape") {
                  e.stopPropagation();
                  setOpen(false);
                }
              }}
              className="relative flex max-h-[min(30rem,100%)] w-full max-w-lg flex-col overflow-hidden rounded-2xl border bg-popover text-popover-foreground shadow-raised"
            >
              <div className="flex items-center gap-2.5 border-b px-3.5">
                <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                <input
                  ref={input}
                  role="combobox"
                  aria-expanded
                  aria-controls={`${id}-list`}
                  aria-autocomplete="list"
                  aria-activedescendant={options.length ? `${id}-o-${active}` : undefined}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={placeholder}
                  onKeyDown={(e) => {
                    const n = options.length;
                    if (!n) return;
                    if (e.key === "ArrowDown") setActive((a) => (a + 1) % n);
                    else if (e.key === "ArrowUp") setActive((a) => (a - 1 + n) % n);
                    else if (e.key === "Home" && e.ctrlKey) setActive(0);
                    else if (e.key === "End" && e.ctrlKey) setActive(n - 1);
                    else if (e.key === "Enter") run(options[active].item);
                    else return;
                    e.preventDefault();
                  }}
                  className="h-12 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted-foreground"
                />
                <kbd className="rounded-md border bg-muted px-1.5 font-sans text-[11px] leading-5 text-muted-foreground">esc</kbd>
              </div>

              <div ref={list} id={`${id}-list`} role="listbox" aria-label="Results" className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5">
                {(fallback ? [["Search", [{ item: fallback, hits: [] as number[], score: 0 }]] as const] : groups).map(([group, rows]) => (
                  <div key={group} role="group" aria-label={group} className="mb-1">
                    <p className="px-2.5 pb-1 pt-2 text-[11px] font-medium text-muted-foreground">{group}</p>
                    {rows.map((r) => {
                      index += 1;
                      const i = index;
                      const on = i === active;
                      return (
                        <div
                          key={`${group}-${r.item.id}`}
                          id={`${id}-o-${i}`}
                          role="option"
                          aria-selected={on}
                          onPointerMove={() => setActive(i)}
                          onClick={() => run(r.item)}
                          className={cn("relative flex h-11 cursor-pointer items-center gap-3 rounded-lg px-2.5 text-sm", on ? "text-foreground" : "text-foreground/85")}
                        >
                          {on && <motion.span layoutId={`${id}-hl`} className="absolute inset-0 rounded-lg bg-muted" transition={{ type: "spring", stiffness: 700, damping: 48 }} />}
                          <span className={cn("relative grid size-7 shrink-0 place-items-center rounded-md border bg-card text-muted-foreground [&_svg]:size-3.5", on && "text-primary")}>{r.item.icon}</span>
                          <span className="relative min-w-0 flex-1 truncate"><Marked text={r.item.label} hits={r.hits} /></span>
                          {r.item.hint && <span dir="ltr" className="relative shrink-0 text-xs tabular-nums text-muted-foreground">{r.item.hint}</span>}
                          {on && <motion.span initial={{ opacity: 0, x: -4 }} animate={{ opacity: 1, x: 0 }} className="relative text-muted-foreground"><ArrowRight className="size-4 rtl:rotate-180" /></motion.span>}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-4 border-t bg-muted/40 px-3.5 py-2 text-[11px] text-muted-foreground">
                <span className="flex items-center gap-1"><kbd className="rounded border bg-card px-1 font-sans">↑</kbd><kbd className="rounded border bg-card px-1 font-sans">↓</kbd> to move</span>
                <span className="flex items-center gap-1"><kbd className="rounded border bg-card px-1 font-sans"><CornerDownLeft className="inline size-3" /></kbd> to open</span>
                <span className="ms-auto tabular-nums">{options.length} {options.length === 1 ? "result" : "results"}</span>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}

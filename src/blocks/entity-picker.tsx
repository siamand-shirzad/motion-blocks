// Entity picker: a search-as-you-type combobox for choosing a customer or
// supplier (a "party") on a document. Typing filters by name, phone, city or
// account code, ignoring case, accents and the spaces in phone numbers, and
// highlights what matched. Chips at the top narrow the list to customers or
// suppliers; each result shows initials, the kind, a phone and the balance.
// With no exact match the last option offers to create the party from what
// you typed. Once chosen, the field shows the party's avatar and a clear
// button. The highlight glides between results.
// ARIA combobox pattern: the input has role="combobox" with
// aria-activedescendant; ArrowUp/Down move, Enter picks, Escape closes (a
// second Escape clears the text), Tab leaves. The list flips above the field
// when there isn't room below.

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronsUpDown, Plus, Search, X } from "lucide-react";

import { cn } from "@/lib/cn";

export type Party = { id: string; name: string; kind: "customer" | "supplier"; phone?: string; city?: string; code?: string; balance?: number };

export type EntityPickerProps = {
  items?: Party[];
  value?: Party | null;
  defaultValue?: Party | null;
  onChange?: (party: Party | null) => void;
  /** Offer "Create …" when nothing matches exactly. */
  allowCreate?: boolean;
  onCreate?: (name: string) => Party | void;
  /** Show the customer / supplier chips. */
  kindFilter?: boolean;
  maxResults?: number;
  label?: string;
  placeholder?: string;
  className?: string;
};

export const SAMPLE_PARTIES: Party[] = [
  { id: "c1", name: "Northwind Builders", kind: "customer", phone: "(415) 555-0132", city: "Oakland", code: "C-1001", balance: 12480 },
  { id: "c2", name: "Harbor Interiors", kind: "customer", phone: "(415) 555-0178", city: "San Francisco", code: "C-1002", balance: 0 },
  { id: "c3", name: "Atlas Drywall Co.", kind: "customer", phone: "(510) 555-0144", city: "Berkeley", code: "C-1003", balance: 860 },
  { id: "c4", name: "Summit Ceilings", kind: "customer", phone: "(650) 555-0119", city: "San Mateo", code: "C-1004", balance: 5730.25 },
  { id: "c5", name: "Ironwood Homes", kind: "customer", phone: "(408) 555-0190", city: "San José", code: "C-1005", balance: 22140 },
  { id: "s1", name: "Gulf Gypsum Supply", kind: "supplier", phone: "(209) 555-0101", city: "Stockton", code: "S-2001", balance: -18400 },
  { id: "s2", name: "Pacific Metal Studs", kind: "supplier", phone: "(916) 555-0166", city: "Sacramento", code: "S-2002", balance: -3120 },
  { id: "s3", name: "Bay Acoustic Panels", kind: "supplier", phone: "(707) 555-0127", city: "Napa", code: "S-2003", balance: 0 },
];

/** Lowercase, strip accents and collapse separators so "san jose" finds "San José" and "4155550132" finds "(415) 555-0132". */
const norm = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
const digits = (s: string) => s.replace(/\D/g, "");

function Highlight({ text, query }: { text: string; query: string }) {
  const q = norm(query.trim());
  const i = q ? norm(text).indexOf(q) : -1;
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark className="rounded-[3px] bg-primary/15 px-px text-foreground">{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}

const initials = (n: string) => n.split(/\s+/).map((w) => w[0]).filter(Boolean).slice(0, 2).join("").toUpperCase();
const money = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

function Avatar({ party, size = 32 }: { party: Party; size?: number }) {
  // Hue from the name so the same party always gets the same chip, using chart tokens only.
  const tone = ["--chart-1", "--chart-2", "--chart-3", "--chart-4", "--chart-5"][[...party.name].reduce((n, c) => n + c.charCodeAt(0), 0) % 5];
  return (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center rounded-full text-[11px] font-semibold"
      style={{ width: size, height: size, background: `color-mix(in oklab, var(${tone}) 16%, transparent)`, color: `color-mix(in oklab, var(${tone}) 75%, var(--foreground))` }}
    >
      {initials(party.name)}
    </span>
  );
}

export function EntityPicker({
  items: itemsProp = SAMPLE_PARTIES,
  value: controlled,
  defaultValue = null,
  onChange,
  allowCreate = true,
  onCreate,
  kindFilter = true,
  maxResults = 6,
  label = "Customer",
  placeholder = "Search name, phone or city",
  className,
}: EntityPickerProps) {
  const [created, setCreated] = useState<Party[]>([]);
  const items = useMemo(() => [...created, ...itemsProp], [created, itemsProp]);
  const [inner, setInner] = useState<Party | null>(defaultValue);
  const value = controlled !== undefined ? controlled : inner;
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState(false);
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<"all" | Party["kind"]>("all");
  const [active, setActive] = useState(0);
  const [up, setUp] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();

  const results = useMemo(() => {
    const q = norm(query.trim());
    const qd = digits(query);
    return items
      .filter((p) => kind === "all" || p.kind === kind)
      .filter((p) => !q || norm(`${p.name} ${p.city ?? ""} ${p.code ?? ""}`).includes(q) || (qd.length >= 3 && digits(p.phone ?? "").includes(qd)))
      .sort((a, b) => Number(!norm(a.name).startsWith(q)) - Number(!norm(b.name).startsWith(q)))
      .slice(0, maxResults);
  }, [items, query, kind, maxResults]);
  const exact = items.some((p) => norm(p.name) === norm(query.trim()));
  const showCreate = allowCreate && query.trim().length > 1 && !exact;
  const total = results.length + (showCreate ? 1 : 0);

  useEffect(() => setActive(0), [query, kind]);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) close();
    };
    document.addEventListener("pointerdown", outside);
    const r = root.current?.getBoundingClientRect();
    let bottom = window.innerHeight;
    for (let el = root.current?.parentElement; el; el = el.parentElement)
      if (getComputedStyle(el).overflowY !== "visible") {
        bottom = Math.min(bottom, el.getBoundingClientRect().bottom);
        break;
      }
    setUp(!!r && bottom - r.bottom < 300 && r.top - 0 > bottom - r.bottom);
    return () => document.removeEventListener("pointerdown", outside);
    // close only touches state setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const close = () => {
    setOpen(false);
    setEditing(false);
    setQuery("");
  };
  const choose = (p: Party | null) => {
    setInner(p);
    onChange?.(p);
    close();
  };
  const create = () => {
    const name = query.trim();
    const made = onCreate?.(name) ?? { id: `new-${Date.now()}`, name, kind: kind === "supplier" ? "supplier" : "customer", balance: 0 };
    setCreated((c) => [made, ...c]);
    choose(made);
  };

  const showValue = value && !editing;
  return (
    <div ref={root} className={cn("relative w-80 max-w-full", className)}>
      <label htmlFor={`${id}-input`} className="mb-1.5 block text-xs font-medium text-muted-foreground">{label}</label>
      <div className={cn("flex h-11 items-center gap-2 rounded-xl border bg-card px-2.5 shadow-card transition-[border-color,box-shadow]", open && "border-ring ring-[3px] ring-ring/30")}>
        <AnimatePresence mode="popLayout" initial={false}>
          {showValue ? (
            <motion.span key={value.id} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.6, opacity: 0 }} transition={{ type: "spring", stiffness: 520, damping: 28 }}>
              <Avatar party={value} size={28} />
            </motion.span>
          ) : (
            <motion.span key="search" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="grid size-7 place-items-center text-muted-foreground">
              <Search className="size-4" />
            </motion.span>
          )}
        </AnimatePresence>
        <input
          ref={input}
          id={`${id}-input`}
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={open && total ? `${id}-opt-${active}` : undefined}
          autoComplete="off"
          placeholder={placeholder}
          value={showValue ? value.name : query}
          onFocus={(e) => {
            setOpen(true);
            // Typing over a chosen party replaces its name rather than appending to it.
            if (showValue) e.currentTarget.select();
          }}
          onClick={(e) => {
            setOpen(true);
            if (showValue) e.currentTarget.select();
          }}
          onChange={(e) => {
            setEditing(true);
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              if (!open) return setOpen(true);
              if (total) setActive((a) => (a + (e.key === "ArrowDown" ? 1 : -1) + total) % total);
            } else if (e.key === "Enter" && open && total) {
              e.preventDefault();
              if (active < results.length) choose(results[active]);
              else create();
            } else if (e.key === "Escape") {
              if (open) close();
              else if (value) choose(null);
            } else if (e.key === "Tab") close();
          }}
          className={cn("h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground", showValue && "font-medium")}
        />
        {showValue && value.kind && <span className="hidden rounded-full bg-muted px-2 py-0.5 text-[11px] capitalize text-muted-foreground min-[360px]:inline">{value.kind}</span>}
        {value ? (
          <button type="button" aria-label={`Clear ${label.toLowerCase()}`} onClick={() => { choose(null); input.current?.focus(); }} className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
            <X className="size-4" />
          </button>
        ) : (
          <ChevronsUpDown aria-hidden className="me-1 size-4 shrink-0 text-muted-foreground" />
        )}
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: up ? 6 : -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.12 } }}
            transition={{ type: "spring", stiffness: 520, damping: 36 }}
            className={cn("absolute inset-x-0 z-30 overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-raised", up ? "bottom-[3.25rem] origin-bottom" : "top-full mt-1.5 origin-top")}
          >
            {kindFilter && (
              <div className="flex gap-1 border-b p-1.5" role="group" aria-label="Kind">
                {(["all", "customer", "supplier"] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={kind === k}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => setKind(k)}
                    className={cn("relative h-7 rounded-md px-2.5 text-xs font-medium capitalize outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", kind === k ? "text-primary" : "text-muted-foreground hover:text-foreground")}
                  >
                    {kind === k && <motion.span layoutId={`${id}-kind`} className="absolute inset-0 rounded-md bg-primary/10" transition={{ type: "spring", stiffness: 600, damping: 40 }} />}
                    <span className="relative">{k === "all" ? "All" : `${k}s`}</span>
                  </button>
                ))}
              </div>
            )}
            <ul id={`${id}-list`} role="listbox" aria-label={`${label} results`} className="max-h-48 overflow-y-auto p-1">
              {results.map((p, i) => (
                <motion.li
                  key={p.id}
                  id={`${id}-opt-${i}`}
                  role="option"
                  aria-selected={active === i}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.025 }}
                  onPointerMove={() => setActive(i)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(p)}
                  className="relative flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1"
                >
                  {active === i && <motion.span layoutId={`${id}-hl`} className="absolute inset-0 rounded-lg bg-muted" transition={{ type: "spring", stiffness: 700, damping: 45 }} />}
                  <span className="relative"><Avatar party={p} /></span>
                  <span className="relative min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium"><Highlight text={p.name} query={query} /></span>
                    <span className="block truncate text-xs text-muted-foreground" dir="auto">
                      <span className="capitalize">{p.kind}</span>
                      {p.city && <> · <Highlight text={p.city} query={query} /></>}
                      {p.phone && <> · <span dir="ltr">{p.phone}</span></>}
                    </span>
                  </span>
                  {p.balance !== undefined && p.balance !== 0 && (
                    <span dir="ltr" className={cn("relative shrink-0 text-xs font-medium tabular-nums", p.balance > 0 ? "text-foreground" : "text-muted-foreground")} title={p.balance > 0 ? "They owe" : "We owe"}>
                      {money(Math.abs(p.balance))}
                    </span>
                  )}
                </motion.li>
              ))}
              {showCreate && (
                <li
                  id={`${id}-opt-${results.length}`}
                  role="option"
                  aria-selected={active === results.length}
                  onPointerMove={() => setActive(results.length)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={create}
                  className="relative flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg px-2 text-sm text-primary"
                >
                  {active === results.length && <motion.span layoutId={`${id}-hl`} className="absolute inset-0 rounded-lg bg-primary/10" transition={{ type: "spring", stiffness: 700, damping: 45 }} />}
                  <span className="relative grid size-8 place-items-center rounded-full border border-dashed border-primary/50"><Plus className="size-4" /></span>
                  <span className="relative truncate">Create “{query.trim()}”</span>
                </li>
              )}
              {total === 0 && <li className="px-3 py-6 text-center text-sm text-muted-foreground">No parties match “{query}”</li>}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

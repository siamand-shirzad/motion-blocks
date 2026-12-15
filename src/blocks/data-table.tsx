// Data table: the workhorse list of an admin app, typed over your row shape
// (DataTable<T>) with column definitions. It has a toolbar (global search,
// per-column facet filters, a column-visibility menu, a density toggle and the
// row count), sortable headers that cycle ascending, descending and off, row
// selection with an indeterminate "select page" checkbox and a bulk-action bar
// that slides up, a sticky header, pagination with a page-size picker, a ⋯
// menu per row that never triggers the row's own click, plus loading
// skeleton and empty states. When its container is narrower than
// `cardBreakpoint` it turns into a card list, so it works in a phone layout
// without a second component.
// Motion stays quiet: rows ease in with a small stagger, glide to their new
// place when sorted, and menus pop from their trigger.
// Keyboard: rows have one tab stop; ArrowUp/Down move between rows, Home/End
// jump, Space toggles selection and Enter opens the row. Menus are real
// role="menu" lists with arrows, Home/End, Escape (focus returns to the
// trigger) and Tab to leave. Sorting sets aria-sort on the header cell.

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowDown, ArrowUp, ArrowUpDown, Check, ChevronLeft, ChevronRight, Columns3, Ellipsis, Inbox, ListFilter, Rows3, Search, X } from "lucide-react";

import { cn } from "@/lib/cn";

export type Column<T> = {
  id: string;
  header: string;
  /** The plain value used for search, sort, filters and the card layout. */
  accessor?: (row: T) => string | number | null | undefined;
  /** Custom cell rendering; falls back to the accessor's value. */
  cell?: (row: T) => ReactNode;
  sortable?: boolean;
  /** Offer a facet filter with this column's distinct values. */
  filterable?: boolean;
  align?: "start" | "center" | "end";
  width?: number | string;
  /** Allow hiding from the columns menu (default true). */
  hideable?: boolean;
  defaultHidden?: boolean;
  /** Keep this column's digits left-to-right in RTL (ids, amounts). */
  ltr?: boolean;
};

export type RowAction<T> = { label: string; icon?: ReactNode; destructive?: boolean; onSelect: (row: T) => void };
export type BulkAction<T> = { label: string; icon?: ReactNode; destructive?: boolean; onSelect: (rows: T[]) => void };

export type DataTableProps<T> = {
  data?: T[];
  columns?: Column<T>[];
  getRowId?: (row: T, index: number) => string;
  rowActions?: RowAction<T>[];
  bulkActions?: BulkAction<T>[];
  onRowClick?: (row: T) => void;
  selectable?: boolean;
  searchPlaceholder?: string;
  pageSizes?: number[];
  defaultPageSize?: number;
  density?: "compact" | "comfortable";
  loading?: boolean;
  emptyMessage?: string;
  /** Delay between rows as they ease in, in ms. */
  stagger?: number;
  /** Below this container width (px) rows become cards. */
  cardBreakpoint?: number;
  caption?: string;
  className?: string;
};

/* ------------------------------------------------------------------ sample data */

export type Order = { id: string; customer: string; product: string; qty: number; unit: string; amount: number; status: "Draft" | "Issued" | "Paid" | "Cancelled"; date: string };

const CUSTOMERS = ["Northwind Builders", "Harbor Interiors", "Atlas Drywall Co.", "Summit Ceilings", "Keystone Renovations", "Bluebird Contractors", "Ironwood Homes", "Cedar & Stone"];
const PRODUCTS: [string, string, number][] = [
  ["Gypsum board 12.5 mm", "sheet", 9.8],
  ["Metal stud C-50", "piece", 4.25],
  ["Ceiling tile 60×60", "box", 38],
  ["Joint compound 25 kg", "bag", 21.5],
  ["Acoustic panel", "m²", 27.4],
  ["Drywall screws 3.5×25", "box", 12.9],
];
const STATUSES: Order["status"][] = ["Paid", "Issued", "Issued", "Draft", "Paid", "Cancelled"];

export const SAMPLE_ORDERS: Order[] = Array.from({ length: 48 }, (_, i) => {
  const r = (n: number) => Math.abs(Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1;
  const [product, unit, price] = PRODUCTS[Math.floor(r(1) * PRODUCTS.length)];
  const qty = 10 + Math.floor(r(2) * 240);
  const d = new Date(Date.UTC(2026, 10, 30) - i * 86400000 * (0.6 + r(4)));
  return {
    id: `SO-${2088 - i}`,
    customer: CUSTOMERS[Math.floor(r(3) * CUSTOMERS.length)],
    product,
    qty,
    unit,
    amount: Math.round(qty * price * 100) / 100,
    status: STATUSES[Math.floor(r(5) * STATUSES.length)],
    date: d.toISOString().slice(0, 10),
  };
});

const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });
const STATUS_TONE: Record<Order["status"], string> = {
  Draft: "border-border bg-muted text-muted-foreground",
  Issued: "border-primary/25 bg-primary/10 text-primary",
  Paid: "border-success/30 bg-success/12 text-[color-mix(in_oklab,var(--success)_85%,var(--foreground))]",
  Cancelled: "border-destructive/25 bg-destructive/10 text-destructive",
};

export const ORDER_COLUMNS: Column<Order>[] = [
  { id: "id", header: "Order", accessor: (o) => o.id, sortable: true, hideable: false, ltr: true, cell: (o) => <span className="font-medium tabular-nums">{o.id}</span> },
  {
    id: "customer",
    header: "Customer",
    accessor: (o) => o.customer,
    sortable: true,
    filterable: true,
    cell: (o) => (
      <span className="flex min-w-0 items-center gap-2">
        <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-primary/10 text-[10px] font-semibold text-primary">
          {o.customer.split(" ").map((w) => w[0]).slice(0, 2).join("")}
        </span>
        <span className="truncate">{o.customer}</span>
      </span>
    ),
  },
  { id: "product", header: "Product", accessor: (o) => o.product, sortable: true, filterable: true, cell: (o) => <span className="truncate text-muted-foreground">{o.product}</span> },
  { id: "qty", header: "Qty", accessor: (o) => o.qty, sortable: true, align: "end", ltr: true, cell: (o) => <span className="tabular-nums">{o.qty.toLocaleString("en-US")} <span className="text-muted-foreground">{o.unit}</span></span> },
  { id: "amount", header: "Amount", accessor: (o) => o.amount, sortable: true, align: "end", ltr: true, cell: (o) => <span className="font-medium tabular-nums">{usd(o.amount)}</span> },
  {
    id: "status",
    header: "Status",
    accessor: (o) => o.status,
    sortable: true,
    filterable: true,
    cell: (o) => <span className={cn("inline-flex h-6 items-center rounded-full border px-2 text-[11px] font-medium", STATUS_TONE[o.status])}>{o.status}</span>,
  },
  {
    id: "date",
    header: "Date",
    accessor: (o) => o.date,
    sortable: true,
    cell: (o) => <span className="whitespace-nowrap tabular-nums text-muted-foreground">{new Date(`${o.date}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })}</span>,
  },
];

/* ------------------------------------------------------------------ menu primitive */

export type MenuEntry = { key: string; label: ReactNode; icon?: ReactNode; checked?: boolean; destructive?: boolean; keepOpen?: boolean; onSelect: () => void } | { key: string; heading: string };

/** A non-modal dropdown menu with fixed positioning (so table scroll areas never clip it). */
export function Menu({ label, trigger, items, align = "end", width = 208 }: { label: string; trigger: (p: { open: boolean }) => ReactNode; items: MenuEntry[]; align?: "start" | "end"; width?: number }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<CSSProperties>({});
  const btn = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const id = useId();

  useLayoutEffect(() => {
    if (!open || !btn.current || !menu.current) return;
    const r = btn.current.getBoundingClientRect();
    const h = menu.current.offsetHeight;
    const rtl = getComputedStyle(btn.current).direction === "rtl";
    const atEnd = (align === "end") !== rtl; // physical right edge
    const left = Math.min(Math.max(8, atEnd ? r.right - width : r.left), window.innerWidth - width - 8);
    const below = r.bottom + 6 + h < window.innerHeight - 8 || r.top < h + 14;
    setPos({ left, top: below ? r.bottom + 6 : r.top - 6 - h, width, transformOrigin: below ? "top" : "bottom" });
    menu.current.querySelector<HTMLElement>("[role^=menuitem]")?.focus();
  }, [open, align, width]);

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (menu.current?.contains(e.target as Node) || btn.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    const onResize = () => setOpen(false);
    document.addEventListener("pointerdown", close);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("pointerdown", close);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  const onKey = (e: ReactKeyboardEvent) => {
    const els = Array.from(menu.current?.querySelectorAll<HTMLElement>("[role^=menuitem]") ?? []);
    const i = els.indexOf(document.activeElement as HTMLElement);
    if (e.key === "ArrowDown") els[(i + 1) % els.length]?.focus();
    else if (e.key === "ArrowUp") els[(i - 1 + els.length) % els.length]?.focus();
    else if (e.key === "Home") els[0]?.focus();
    else if (e.key === "End") els[els.length - 1]?.focus();
    else if (e.key === "Escape") {
      setOpen(false);
      btn.current?.focus();
    } else if (e.key === "Tab") setOpen(false);
    else return;
    if (e.key !== "Tab") e.preventDefault();
  };

  return (
    // Clicks inside never reach a clickable row behind the menu.
    <span className="inline-flex" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      <button
        ref={btn}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className="inline-flex rounded-lg outline-none focus-visible:[&>span]:ring-[3px] focus-visible:[&>span]:ring-ring/50"
      >
        {trigger({ open })}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            ref={menu}
            id={id}
            role="menu"
            aria-label={label}
            onKeyDown={onKey}
            style={{ position: "fixed", ...pos }}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.1 } }}
            transition={{ type: "spring", stiffness: 600, damping: 36 }}
            className="z-50 max-h-80 overflow-y-auto rounded-xl border bg-popover p-1 text-sm text-popover-foreground shadow-raised"
          >
            {items.map((it) =>
              "heading" in it ? (
                <p key={it.key} className="px-2.5 pb-1 pt-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{it.heading}</p>
              ) : (
                <button
                  key={it.key}
                  type="button"
                  role={it.checked === undefined ? "menuitem" : "menuitemcheckbox"}
                  aria-checked={it.checked}
                  tabIndex={-1}
                  onClick={() => {
                    it.onSelect();
                    if (!it.keepOpen) {
                      setOpen(false);
                      btn.current?.focus();
                    }
                  }}
                  className={cn(
                    "flex min-h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-start outline-none hover:bg-muted focus:bg-muted [&_svg]:size-4 [&_svg]:shrink-0",
                    it.destructive && "text-destructive",
                  )}
                >
                  {it.checked !== undefined && (
                    <span className={cn("grid size-4 place-items-center rounded border transition-colors", it.checked ? "border-primary bg-primary text-primary-foreground" : "border-input")}>
                      {it.checked && <Check className="!size-3" strokeWidth={3} />}
                    </span>
                  )}
                  {it.icon && <span className={cn(!it.destructive && "text-muted-foreground")}>{it.icon}</span>}
                  <span className="min-w-0 flex-1 truncate">{it.label}</span>
                </button>
              ),
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </span>
  );
}

/* ------------------------------------------------------------------ table */

function Checkbox({ checked, indeterminate, onChange, label }: { checked: boolean; indeterminate?: boolean; onChange: () => void; label: string }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = !!indeterminate;
  }, [indeterminate]);
  return (
    // The label is the 40px hit area around a 16px box; it swallows the row click.
    <label className="-m-3 inline-flex cursor-pointer p-3" onClick={(e) => e.stopPropagation()}>
      <input ref={ref} type="checkbox" aria-label={label} checked={checked} onChange={onChange} onKeyDown={(e) => e.stopPropagation()} className="size-4 cursor-pointer rounded accent-primary outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50" />
    </label>
  );
}

const toolBtn = "inline-flex h-10 items-center gap-1.5 rounded-lg border bg-card px-3 text-sm font-medium text-foreground shadow-card transition-colors hover:bg-muted [&_svg]:size-4 [&_svg]:text-muted-foreground";
const ALIGN = { start: "text-start", center: "text-center", end: "text-end" } as const;
const JUSTIFY = { start: "justify-start", center: "justify-center", end: "justify-end" } as const;

export function DataTable<T>({
  data = SAMPLE_ORDERS as unknown as T[],
  columns = ORDER_COLUMNS as unknown as Column<T>[],
  getRowId = (row: T, i: number) => {
    const id = (row as { id?: unknown }).id;
    return typeof id === "string" || typeof id === "number" ? String(id) : String(i);
  },
  rowActions,
  bulkActions,
  onRowClick,
  selectable = true,
  searchPlaceholder = "Search orders…",
  pageSizes = [5, 10, 20, 50],
  defaultPageSize = 10,
  density: densityProp = "comfortable",
  loading = false,
  emptyMessage = "No rows to show",
  stagger = 24,
  cardBreakpoint = 560,
  caption = "Orders",
  className,
}: DataTableProps<T>) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<{ id: string; dir: 1 | -1 } | null>(null);
  const [filters, setFilters] = useState<Record<string, string[]>>({});
  const [hidden, setHidden] = useState<Set<string>>(() => new Set(columns.filter((c) => c.defaultHidden).map((c) => c.id)));
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(defaultPageSize);
  const [density, setDensity] = useState(densityProp);
  const [focusRow, setFocusRow] = useState(0);
  const [narrow, setNarrow] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const rowRefs = useRef<(HTMLElement | null)[]>([]);
  useEffect(() => setDensity(densityProp), [densityProp]);

  // Switch to cards by the container's width, not the viewport's.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setNarrow(e.contentRect.width < cardBreakpoint));
    ro.observe(el);
    return () => ro.disconnect();
  }, [cardBreakpoint]);

  const value = (c: Column<T>, row: T) => c.accessor?.(row) ?? "";
  const visible = columns.filter((c) => !hidden.has(c.id));

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    let out = data.filter((row) => {
      for (const [id, vals] of Object.entries(filters)) {
        const c = columns.find((col) => col.id === id);
        if (c && vals.length && !vals.includes(String(value(c, row)))) return false;
      }
      return !q || columns.some((c) => String(value(c, row)).toLowerCase().includes(q));
    });
    if (sort) {
      const c = columns.find((col) => col.id === sort.id);
      if (c) out = [...out].sort((a, b) => {
        const x = value(c, a), y = value(c, b);
        return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "en", { numeric: true })) * sort.dir;
      });
    }
    return out;
    // value reads only `columns`, which is listed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, columns, query, filters, sort]);

  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, pages - 1);
  const pageRows = rows.slice(current * pageSize, current * pageSize + pageSize);
  const ids = pageRows.map((r) => getRowId(r, data.indexOf(r)));
  const allOnPage = ids.length > 0 && ids.every((id) => selected.has(id));
  const someOnPage = ids.some((id) => selected.has(id));
  const selectedRows = data.filter((r, i) => selected.has(getRowId(r, i)));
  const activeFilters = Object.values(filters).reduce((n, v) => n + v.length, 0);

  useEffect(() => setPage(0), [query, filters, pageSize]);

  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const togglePage = () =>
    setSelected((s) => {
      const n = new Set(s);
      ids.forEach((id) => (allOnPage ? n.delete(id) : n.add(id)));
      return n;
    });
  const cycleSort = (id: string) => setSort((s) => (!s || s.id !== id ? { id, dir: 1 } : s.dir === 1 ? { id, dir: -1 } : null));

  const focusAt = (i: number) => {
    const n = Math.max(0, Math.min(pageRows.length - 1, i));
    setFocusRow(n);
    rowRefs.current[n]?.focus();
  };
  const onRowKey = (e: ReactKeyboardEvent, i: number, row: T, id: string) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === "ArrowDown") focusAt(i + 1);
    else if (e.key === "ArrowUp") focusAt(i - 1);
    else if (e.key === "Home") focusAt(0);
    else if (e.key === "End") focusAt(pageRows.length - 1);
    else if (e.key === " " && selectable) toggle(id);
    else if (e.key === "Enter") onRowClick?.(row);
    else return;
    e.preventDefault();
  };

  const comfy = density === "comfortable";
  const cellPad = comfy ? "px-3 py-3" : "px-3 py-1.5";
  const rowActionsMenu = (row: T) =>
    rowActions?.length ? (
      <Menu
        label="Row actions"
        width={184}
        trigger={() => (
          <span className="grid size-9 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
            <Ellipsis className="size-4" />
          </span>
        )}
        items={rowActions.map((a, k) => ({ key: String(k), label: a.label, icon: a.icon, destructive: a.destructive, onSelect: () => a.onSelect(row) }))}
      />
    ) : null;

  const filterable = columns.filter((c) => c.filterable);
  const header = (
    <div className="flex flex-wrap items-center gap-2 pb-3">
      <label className="flex h-10 min-w-0 flex-1 basis-48 items-center gap-2 rounded-lg border bg-card px-3 shadow-card focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/30 sm:max-w-64">
        <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={searchPlaceholder} aria-label="Search rows" className="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
        {query && (
          <button type="button" aria-label="Clear search" onClick={() => setQuery("")} className="-me-1.5 grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
            <X className="size-3.5" />
          </button>
        )}
      </label>
      {filterable.length > 0 && (
        <Menu
          label="Filter rows"
          align="start"
          width={232}
          trigger={() => (
            <span className={cn(toolBtn, activeFilters > 0 && "border-primary/40")}>
              <ListFilter /> Filter
              {activeFilters > 0 && <span className="rounded-full bg-primary px-1.5 text-[11px] leading-[18px] text-primary-foreground tabular-nums">{activeFilters}</span>}
            </span>
          )}
          items={[
            ...filterable.flatMap((c): MenuEntry[] => [
              { key: `h-${c.id}`, heading: c.header },
              ...Array.from(new Set(data.map((r) => String(value(c, r)))))
                .sort()
                .map((v) => ({
                  key: `${c.id}-${v}`,
                  label: v,
                  checked: (filters[c.id] ?? []).includes(v),
                  keepOpen: true,
                  onSelect: () =>
                    setFilters((f) => {
                      const list = f[c.id] ?? [];
                      return { ...f, [c.id]: list.includes(v) ? list.filter((x) => x !== v) : [...list, v] };
                    }),
                })),
            ]),
            ...(activeFilters ? [{ key: "clear", label: "Clear filters", icon: <X />, onSelect: () => setFilters({}) }] : []),
          ]}
        />
      )}
      <Menu
        label="Show columns"
        width={200}
        trigger={() => (
          <span className={toolBtn}>
            <Columns3 /> <span className="max-sm:sr-only">Columns</span>
          </span>
        )}
        items={columns
          .filter((c) => c.hideable !== false)
          .map((c) => ({
            key: c.id,
            label: c.header,
            checked: !hidden.has(c.id),
            keepOpen: true,
            onSelect: () =>
              setHidden((h) => {
                const n = new Set(h);
                if (n.has(c.id)) n.delete(c.id);
                else n.add(c.id);
                return n;
              }),
          }))}
      />
      <button
        type="button"
        aria-pressed={!comfy}
        aria-label={comfy ? "Compact rows" : "Comfortable rows"}
        title={comfy ? "Compact rows" : "Comfortable rows"}
        onClick={() => setDensity(comfy ? "compact" : "comfortable")}
        className={cn(toolBtn, "w-10 justify-center px-0 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50")}
      >
        <motion.span animate={{ scaleY: comfy ? 1 : 0.7 }} className="inline-flex"><Rows3 /></motion.span>
      </button>
      <span className="ms-auto text-xs text-muted-foreground tabular-nums" aria-live="polite">
        {loading ? "Loading…" : `${rows.length.toLocaleString("en-US")} ${rows.length === 1 ? "row" : "rows"}`}
      </span>
    </div>
  );

  const empty = (
    <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
      <span className="grid size-11 place-items-center rounded-full bg-muted text-muted-foreground"><Inbox className="size-5" /></span>
      <p className="text-sm font-medium">{query ? `No results for “${query}”` : emptyMessage}</p>
      {(query || activeFilters > 0) && (
        <button type="button" onClick={() => { setQuery(""); setFilters({}); }} className="mt-1 h-9 rounded-lg px-3 text-sm text-primary hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
          Clear search and filters
        </button>
      )}
    </div>
  );

  const rowAnim = (i: number) => ({
    initial: { opacity: 0, y: 6 },
    animate: { opacity: 1, y: 0 },
    transition: { opacity: { duration: 0.2, delay: (i * stagger) / 1000 }, y: { type: "spring" as const, stiffness: 500, damping: 40, delay: (i * stagger) / 1000 }, layout: { type: "spring" as const, stiffness: 500, damping: 44 } },
  });

  return (
    <div ref={root} className={cn("flex min-h-0 w-full flex-col text-sm", className)}>
      {header}
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border bg-card shadow-card">
        {narrow ? (
          /* ---------------- card list ---------------- */
          <ul role="list" aria-label={caption} className="min-h-0 flex-1 divide-y overflow-y-auto">
            {loading
              ? Array.from({ length: 4 }, (_, i) => (
                  <li key={i} className="space-y-2 p-4">
                    <span className="block h-4 w-2/5 rounded bg-muted motion-safe:animate-pulse" />
                    <span className="block h-3 w-3/5 rounded bg-muted motion-safe:animate-pulse" />
                  </li>
                ))
              : pageRows.length === 0
                ? <li>{empty}</li>
                : pageRows.map((row, i) => {
                    const id = ids[i];
                    const [first, ...rest] = visible;
                    return (
                      <motion.li key={`${id}-${current}`} layout="position" {...rowAnim(i)} className={cn("flex gap-3 p-3.5", selected.has(id) && "bg-primary/5")}>
                        {selectable && <span className="pt-0.5"><Checkbox checked={selected.has(id)} onChange={() => toggle(id)} label={`Select ${id}`} /></span>}
                        <button type="button" onClick={() => onRowClick?.(row)} className="min-w-0 flex-1 rounded-md text-start outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                          {first && <div className="mb-1.5 font-medium" dir={first.ltr ? "ltr" : undefined}>{first.cell?.(row) ?? String(value(first, row))}</div>}
                          <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                            {rest.map((c) => (
                              <div key={c.id} className="min-w-0">
                                <dt className="text-muted-foreground">{c.header}</dt>
                                <dd className="truncate" dir={c.ltr ? "ltr" : undefined}>{c.cell?.(row) ?? String(value(c, row))}</dd>
                              </div>
                            ))}
                          </dl>
                        </button>
                        {rowActionsMenu(row)}
                      </motion.li>
                    );
                  })}
          </ul>
        ) : (
          /* ---------------- table ---------------- */
          <div className="min-h-0 flex-1 overflow-auto">
            <table className="w-full border-separate border-spacing-0">
              <caption className="sr-only">{caption}</caption>
              <thead className="sticky top-0 z-10">
                <tr>
                  {selectable && (
                    <th scope="col" className="w-10 border-b bg-card/95 ps-4 backdrop-blur">
                      <Checkbox checked={allOnPage} indeterminate={!allOnPage && someOnPage} onChange={togglePage} label="Select all rows on this page" />
                    </th>
                  )}
                  {visible.map((c) => {
                    const dir = sort?.id === c.id ? sort.dir : 0;
                    return (
                      <th
                        key={c.id}
                        scope="col"
                        aria-sort={dir === 1 ? "ascending" : dir === -1 ? "descending" : undefined}
                        style={{ width: c.width }}
                        className={cn("whitespace-nowrap border-b bg-card/95 px-3 text-xs font-medium text-muted-foreground backdrop-blur", comfy ? "h-11" : "h-9", ALIGN[c.align ?? "start"])}
                      >
                        {c.sortable ? (
                          <button
                            type="button"
                            onClick={() => cycleSort(c.id)}
                            className={cn("-mx-2 inline-flex h-8 items-center gap-1 rounded-md px-2 outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50", dir && "text-foreground", c.align === "end" && "flex-row-reverse")}
                          >
                            {c.header}
                            <AnimatePresence mode="popLayout" initial={false}>
                              <motion.span key={dir} initial={{ opacity: 0, y: dir === -1 ? -4 : 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.14 }} className="inline-flex">
                                {dir === 1 ? <ArrowUp className="size-3.5" /> : dir === -1 ? <ArrowDown className="size-3.5" /> : <ArrowUpDown className="size-3.5 opacity-40" />}
                              </motion.span>
                            </AnimatePresence>
                          </button>
                        ) : (
                          c.header
                        )}
                      </th>
                    );
                  })}
                  {rowActions?.length ? <th scope="col" className="w-12 border-b bg-card/95 backdrop-blur"><span className="sr-only">Actions</span></th> : null}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  Array.from({ length: Math.min(pageSize, 6) }, (_, i) => (
                    <tr key={i}>
                      {selectable && <td className="border-b ps-4"><span className="block size-4 rounded bg-muted motion-safe:animate-pulse" /></td>}
                      {visible.map((c, k) => (
                        <td key={c.id} className={cn("border-b", cellPad)}>
                          <span className={cn("block h-3.5 rounded bg-muted motion-safe:animate-pulse", c.align === "end" && "ms-auto")} style={{ width: `${45 + ((i * 7 + k * 13) % 45)}%`, animationDelay: `${i * 80}ms` }} />
                        </td>
                      ))}
                      {rowActions?.length ? <td className="border-b" /> : null}
                    </tr>
                  ))
                ) : pageRows.length === 0 ? (
                  <tr>
                    <td colSpan={visible.length + (selectable ? 1 : 0) + (rowActions?.length ? 1 : 0)}>{empty}</td>
                  </tr>
                ) : (
                  pageRows.map((row, i) => {
                    const id = ids[i];
                    const on = selected.has(id);
                    return (
                      <motion.tr
                        key={`${id}-${current}`}
                        ref={(el: HTMLTableRowElement | null) => {
                          rowRefs.current[i] = el;
                        }}
                        layout="position"
                        {...rowAnim(i)}
                        tabIndex={i === Math.min(focusRow, pageRows.length - 1) ? 0 : -1}
                        aria-selected={selectable ? on : undefined}
                        onFocus={() => setFocusRow(i)}
                        onClick={() => onRowClick?.(row)}
                        onKeyDown={(e) => onRowKey(e, i, row, id)}
                        className={cn(
                          "group outline-none transition-colors focus-visible:bg-accent/60 [&>td]:border-b [&:last-child>td]:border-b-0",
                          onRowClick && "cursor-pointer",
                          on ? "bg-primary/[0.06] hover:bg-primary/10" : "hover:bg-muted/60",
                        )}
                      >
                        {selectable && (
                          <td className="relative ps-4">
                            {on && <span aria-hidden className="absolute inset-y-0 start-0 w-0.5 bg-primary" />}
                            <Checkbox checked={on} onChange={() => toggle(id)} label={`Select ${id}`} />
                          </td>
                        )}
                        {visible.map((c) => (
                          <td key={c.id} dir={c.ltr ? "ltr" : undefined} className={cn("max-w-64 whitespace-nowrap", cellPad, ALIGN[c.align ?? "start"])}>
                            <div className={cn("flex min-w-0 items-center", JUSTIFY[c.ltr && c.align === "end" ? "end" : (c.align ?? "start")])}>{c.cell?.(row) ?? String(value(c, row))}</div>
                          </td>
                        ))}
                        {rowActions?.length ? <td className="pe-2 text-end">{rowActionsMenu(row)}</td> : null}
                      </motion.tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Bulk actions slide up over the footer while rows are selected. */}
        <AnimatePresence>
          {selected.size > 0 && (
            <motion.div
              initial={{ y: "100%", opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: "100%", opacity: 0 }}
              transition={{ type: "spring", stiffness: 500, damping: 40 }}
              className="absolute inset-x-2 bottom-2 z-20 flex items-center gap-1 rounded-xl bg-foreground px-2 py-1.5 text-background shadow-raised"
              role="region"
              aria-label="Selection actions"
            >
              <span className="px-2 text-sm font-medium tabular-nums">{selected.size} selected</span>
              <span className="ms-auto flex items-center gap-1">
                {(bulkActions ?? [{ label: "Export", onSelect: () => {} }]).map((a) => (
                  <button
                    key={a.label}
                    type="button"
                    onClick={() => a.onSelect(selectedRows)}
                    className={cn("inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium hover:bg-background/15 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/60 [&_svg]:size-4", a.destructive && "text-[color-mix(in_oklab,var(--destructive)_60%,var(--background))]")}
                  >
                    {a.icon}
                    {a.label}
                  </button>
                ))}
                <button type="button" aria-label="Clear selection" onClick={() => setSelected(new Set())} className="grid size-9 place-items-center rounded-lg hover:bg-background/15 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/60">
                  <X className="size-4" />
                </button>
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t px-3 py-2 text-xs text-muted-foreground">
          <label className="flex items-center gap-2">
            <span className="max-sm:sr-only">Rows per page</span>
            <select value={pageSize} onChange={(e) => setPageSize(Number(e.target.value))} className="h-8 rounded-md border bg-card px-1.5 text-xs text-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
              {pageSizes.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <span className="ms-auto tabular-nums" dir="ltr">
            {rows.length ? `${(current * pageSize + 1).toLocaleString("en-US")}–${Math.min(rows.length, (current + 1) * pageSize).toLocaleString("en-US")} of ${rows.length.toLocaleString("en-US")}` : "0 of 0"}
          </span>
          <span className="flex items-center gap-1">
            <button type="button" aria-label="Previous page" disabled={current === 0} onClick={() => setPage(current - 1)} className="grid size-9 place-items-center rounded-lg border bg-card text-foreground hover:bg-muted disabled:opacity-40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
              <ChevronLeft className="size-4 rtl:rotate-180" />
            </button>
            <span className="min-w-16 text-center tabular-nums">Page {current + 1} of {pages}</span>
            <button type="button" aria-label="Next page" disabled={current >= pages - 1} onClick={() => setPage(current + 1)} className="grid size-9 place-items-center rounded-lg border bg-card text-foreground hover:bg-muted disabled:opacity-40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
              <ChevronRight className="size-4 rtl:rotate-180" />
            </button>
          </span>
        </div>
      </div>
    </div>
  );
}

// Line items editor: the product table of an invoice. Each row picks a product
// from a searchable popover (with a stock hint), takes a quantity, unit price,
// discount and tax rate, and shows its own total. Rows drag to reorder by their
// grip (or Alt + arrow keys on the grip), and the totals under the table roll
// as you type. Line maths: round(qty × price) − discount + round(after × tax%).
//
// Responsive by container, not viewport: below ~40rem each row becomes a
// compact card, above it the rows line up as table columns. Keyboard:
// Arrow keys + Enter pick in the product list, Escape closes it. Money columns
// stay dir="ltr"; everything else follows the page direction.

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { AnimatePresence, Reorder, animate, motion, useDragControls, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { GripVertical, Package, Plus, Search, Trash2, TriangleAlert } from "lucide-react";

import { cn } from "@/lib/cn";

export type CatalogProduct = { id: string; sku: string; name: string; unit: string; price: number; stock: number };
export type LineItem = { id: string; productId: string | null; qty: number; unitPrice: number; discount: number; taxRate: number };

export type LineItemsEditorProps = {
  catalog?: CatalogProduct[];
  value?: LineItem[];
  defaultValue?: LineItem[];
  onChange?: (items: LineItem[]) => void;
  currency?: string;
  /** Tax rate given to a newly added row, in percent. */
  defaultTaxRate?: number;
  showDiscount?: boolean;
  reorderable?: boolean;
  className?: string;
};

const CATALOG: CatalogProduct[] = [
  { id: "p1", sku: "GB-12", name: "Gypsum board 12.5 mm", unit: "sheet", price: 9.8, stock: 420 },
  { id: "p2", sku: "GB-15", name: "Fire-rated board 15 mm", unit: "sheet", price: 14.5, stock: 96 },
  { id: "p3", sku: "ST-70", name: "Steel stud 70 mm × 3 m", unit: "pc", price: 3.4, stock: 1180 },
  { id: "p4", sku: "TR-24", name: "Ceiling T-grid main tee 3.6 m", unit: "pc", price: 2.15, stock: 35 },
  { id: "p5", sku: "SC-25", name: "Drywall screws 25 mm (1000)", unit: "box", price: 6.9, stock: 210 },
  { id: "p6", sku: "JC-20", name: "Joint compound 20 kg", unit: "bag", price: 12.0, stock: 58 },
  { id: "p7", sku: "TL-60", name: "Mineral fibre tile 600 × 600", unit: "carton", price: 28.0, stock: 14 },
];

const DEFAULT_ITEMS: LineItem[] = [
  { id: "l1", productId: "p1", qty: 120, unitPrice: 9.8, discount: 40, taxRate: 10 },
  { id: "l2", productId: "p3", qty: 60, unitPrice: 3.4, discount: 0, taxRate: 10 },
  { id: "l3", productId: "p7", qty: 20, unitPrice: 28, discount: 0, taxRate: 10 },
];

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export function lineTotals(l: Pick<LineItem, "qty" | "unitPrice" | "discount" | "taxRate">) {
  const gross = round2(l.qty * l.unitPrice);
  const afterDiscount = Math.max(0, gross - l.discount);
  const tax = round2((afterDiscount * l.taxRate) / 100);
  return { gross, discount: Math.min(l.discount, gross), tax, total: round2(afterDiscount + tax) };
}

const money = (n: number, currency: string) => new Intl.NumberFormat("en-US", { style: "currency", currency }).format(n);

function Rolling({ value, currency }: { value: number; currency: string }) {
  const reduce = useReducedMotion();
  const mv = useMotionValue(value);
  const text = useTransform(mv, (v) => money(v, currency));
  useEffect(() => {
    if (reduce) {
      mv.set(value);
      return;
    }
    const c = animate(mv, value, { type: "spring", stiffness: 260, damping: 30 });
    return () => c.stop();
  }, [value, reduce, mv]);
  return <motion.span dir="ltr" className="tabular-nums">{text}</motion.span>;
}

/** Numeric text field that keeps what you type and commits a clean number on blur. */
function NumField({ value, onValue, label, min = 0, max, step = 1, className }: { value: number; onValue: (n: number) => void; label: string; min?: number; max?: number; step?: number; className?: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft !== null) {
      const n = Number(draft.replace(/[^\d.-]/g, ""));
      if (draft.trim() !== "" && Number.isFinite(n)) onValue(Math.min(max ?? Infinity, Math.max(min, n)));
    }
    setDraft(null);
  };
  return (
    <input
      aria-label={label}
      inputMode="decimal"
      dir="ltr"
      value={draft ?? String(value)}
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        else if (e.key === "Escape") setDraft(null);
        else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
          e.preventDefault();
          onValue(Math.min(max ?? Infinity, Math.max(min, round2(value + (e.key === "ArrowUp" ? step : -step)))));
          setDraft(null);
        }
      }}
      className={cn("h-10 w-full min-w-0 rounded-lg border bg-background px-2.5 text-end text-sm tabular-nums outline-none transition-colors hover:border-input focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50", className)}
    />
  );
}

function ProductPicker({ catalog, product, onPick }: { catalog: CatalogProduct[]; product?: CatalogProduct; onPick: (p: CatalogProduct) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const id = useId();
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? catalog.filter((p) => `${p.name} ${p.sku}`.toLowerCase().includes(s)) : catalog;
  }, [q, catalog]);

  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", down);
    return () => document.removeEventListener("pointerdown", down);
  }, [open]);

  const pick = (p: CatalogProduct) => {
    onPick(p);
    setOpen(false);
    setQ("");
  };
  return (
    <div ref={root} className="relative min-w-0">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          setOpen((o) => !o);
          setActive(0);
        }}
        className="flex h-10 w-full min-w-0 items-center gap-2 rounded-lg border bg-background px-2.5 text-start text-sm outline-none transition-colors hover:border-input focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <Package className="size-4 shrink-0 text-muted-foreground" />
        {product ? (
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium leading-tight">{product.name}</span>
            <span className="block truncate text-[11px] leading-tight text-muted-foreground">{product.sku}</span>
          </span>
        ) : (
          <span className="flex-1 text-muted-foreground">Choose a product</span>
        )}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 520, damping: 36 }}
            className="absolute inset-x-0 top-full z-30 mt-1.5 min-w-64 origin-top overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-raised"
          >
            <div className="flex items-center gap-2 border-b px-3">
              <Search className="size-4 text-muted-foreground" />
              <input
                autoFocus
                aria-label="Search products"
                aria-controls={id}
                placeholder="Search name or SKU"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setActive(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setActive((a) => Math.min(list.length - 1, a + 1));
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setActive((a) => Math.max(0, a - 1));
                  } else if (e.key === "Enter" && list[active]) {
                    e.preventDefault();
                    pick(list[active]);
                  } else if (e.key === "Escape") {
                    e.stopPropagation();
                    setOpen(false);
                  }
                }}
                className="h-10 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              />
            </div>
            <ul id={id} role="listbox" aria-label="Products" className="max-h-56 overflow-y-auto p-1">
              {list.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted-foreground">No products match</li>}
              {list.map((p, i) => (
                <li
                  key={p.id}
                  role="option"
                  aria-selected={p.id === product?.id}
                  onPointerEnter={() => setActive(i)}
                  onClick={() => pick(p)}
                  className={cn("flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-sm", i === active && "bg-accent text-accent-foreground")}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{p.name}</span>
                    <span className="block text-[11px] text-muted-foreground">{p.sku}</span>
                  </span>
                  <span className="text-end text-xs tabular-nums">
                    <span className="block font-medium">{p.price.toFixed(2)}</span>
                    <span className={cn("block", p.stock < 40 ? "text-warning" : "text-muted-foreground")}>{p.stock} in stock</span>
                  </span>
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const COLS = "@2xl:grid-cols-[1.75rem_minmax(0,2.6fr)_5.5rem_6.5rem_5.5rem_4.5rem_7rem_2.5rem] @2xl:items-center";

function Row({ item, catalog, currency, showDiscount, reorderable, onPatch, onRemove, onMove }: { item: LineItem; catalog: CatalogProduct[]; currency: string; showDiscount: boolean; reorderable: boolean; onPatch: (p: Partial<LineItem>) => void; onRemove: () => void; onMove: (dir: -1 | 1) => void }) {
  const controls = useDragControls();
  const product = catalog.find((p) => p.id === item.productId);
  const t = lineTotals(item);
  const short = product && item.qty > product.stock;
  return (
    <Reorder.Item
      value={item}
      dragListener={false}
      dragControls={controls}
      layout="position"
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.15 } }}
      whileDrag={{ scale: 1.01, boxShadow: "0 10px 30px -10px oklch(0 0 0 / 0.25)", zIndex: 20 }}
      className={cn("relative grid list-none grid-cols-2 gap-2 rounded-xl border bg-card p-3 @2xl:rounded-none @2xl:border-0 @2xl:border-b @2xl:bg-transparent @2xl:px-3 @2xl:py-2", COLS)}
    >
      <div className="col-span-2 flex items-center gap-2 @2xl:contents">
        {reorderable ? (
          <button
            type="button"
            aria-label="Drag to reorder. Alt plus arrow keys also moves the row."
            onPointerDown={(e) => controls.start(e)}
            onKeyDown={(e) => {
              if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
                e.preventDefault();
                onMove(e.key === "ArrowUp" ? -1 : 1);
              }
            }}
            className="flex size-10 shrink-0 cursor-grab touch-none items-center justify-center rounded-lg text-muted-foreground outline-none hover:bg-muted active:cursor-grabbing focus-visible:ring-[3px] focus-visible:ring-ring/50 @2xl:size-7"
          >
            <GripVertical className="size-4" />
          </button>
        ) : (
          <span className="hidden @2xl:block" />
        )}
        <div className="min-w-0 flex-1">
          <ProductPicker
            catalog={catalog}
            product={product}
            onPick={(p) => onPatch({ productId: p.id, unitPrice: p.price })}
          />
        </div>
        <button type="button" aria-label="Remove line" onClick={onRemove} className="flex size-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground outline-none transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:ring-[3px] focus-visible:ring-ring/50 @2xl:order-last @2xl:size-8">
          <Trash2 className="size-4" />
        </button>
      </div>
      <label className="grid gap-1 text-[11px] text-muted-foreground @2xl:contents">
        <span className="@2xl:sr-only">Qty</span>
        <NumField label="Quantity" value={item.qty} onValue={(qty) => onPatch({ qty })} min={0} />
      </label>
      <label className="grid gap-1 text-[11px] text-muted-foreground @2xl:contents">
        <span className="@2xl:sr-only">Unit price</span>
        <NumField label="Unit price" value={item.unitPrice} onValue={(unitPrice) => onPatch({ unitPrice })} step={0.1} />
      </label>
      <label className={cn("grid gap-1 text-[11px] text-muted-foreground @2xl:contents", !showDiscount && "hidden")}>
        <span className="@2xl:sr-only">Discount</span>
        <NumField label="Discount amount" value={item.discount} onValue={(discount) => onPatch({ discount })} />
      </label>
      <label className="grid gap-1 text-[11px] text-muted-foreground @2xl:contents">
        <span className="@2xl:sr-only">Tax %</span>
        <NumField label="Tax percent" value={item.taxRate} onValue={(taxRate) => onPatch({ taxRate })} max={100} />
      </label>
      <div className={cn("flex items-center justify-between gap-2 text-sm @2xl:flex-col @2xl:items-end @2xl:justify-center @2xl:gap-0", !showDiscount && "col-span-2")}>
        <span className="text-[11px] text-muted-foreground @2xl:hidden">Line total</span>
        <span dir="ltr" className="font-semibold tabular-nums">{money(t.total, currency)}</span>
        {short && (
          <span className="flex items-center gap-1 text-[11px] text-warning">
            <TriangleAlert className="size-3" />
            {product.stock} in stock
          </span>
        )}
      </div>
    </Reorder.Item>
  );
}

export function LineItemsEditor({ catalog = CATALOG, value, defaultValue = DEFAULT_ITEMS, onChange, currency = "USD", defaultTaxRate = 10, showDiscount = true, reorderable = true, className }: LineItemsEditorProps) {
  const [inner, setInner] = useState(defaultValue);
  const items = value ?? inner;
  const seq = useRef(100);
  const set = (next: LineItem[]) => {
    setInner(next);
    onChange?.(next);
  };
  const patch = (id: string, p: Partial<LineItem>) => set(items.map((l) => (l.id === id ? { ...l, ...p } : l)));
  const move = (index: number, dir: -1 | 1) => {
    const j = index + dir;
    if (j < 0 || j >= items.length) return;
    const next = items.slice();
    [next[index], next[j]] = [next[j], next[index]];
    set(next);
  };

  const sums = items.reduce(
    (a, l) => {
      const t = lineTotals(l);
      return { gross: a.gross + t.gross, discount: a.discount + t.discount, tax: a.tax + t.tax, total: a.total + t.total };
    },
    { gross: 0, discount: 0, tax: 0, total: 0 },
  );

  return (
    <div className={cn("@container w-full", className)}>
      <div className="rounded-2xl border bg-card shadow-card @2xl:overflow-visible">
        <div className={cn("hidden border-b px-3 py-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground @2xl:grid", COLS)}>
          <span />
          <span>Product</span>
          <span className="text-end">Qty</span>
          <span className="text-end">Unit price</span>
          <span className="text-end">{showDiscount ? "Discount" : ""}</span>
          <span className="text-end">Tax %</span>
          <span className="text-end">Total</span>
          <span />
        </div>
        <Reorder.Group axis="y" values={items} onReorder={set} as="ul" className="m-0 grid list-none gap-2 p-2 @2xl:gap-0 @2xl:p-0">
          <AnimatePresence initial={false}>
            {items.map((item, i) => (
              <Row
                key={item.id}
                item={item}
                catalog={catalog}
                currency={currency}
                showDiscount={showDiscount}
                reorderable={reorderable}
                onPatch={(p) => patch(item.id, p)}
                onRemove={() => set(items.filter((l) => l.id !== item.id))}
                onMove={(d) => move(i, d)}
              />
            ))}
          </AnimatePresence>
        </Reorder.Group>
        {items.length === 0 && <p className="px-4 py-8 text-center text-sm text-muted-foreground">No lines yet. Add the first product.</p>}
        <div className="flex flex-wrap items-start justify-between gap-4 border-t p-3">
          <button
            type="button"
            onClick={() => set([...items, { id: `l${seq.current++}`, productId: null, qty: 1, unitPrice: 0, discount: 0, taxRate: defaultTaxRate }])}
            className="flex h-10 items-center gap-2 rounded-lg border border-dashed px-3 text-sm font-medium text-muted-foreground outline-none transition-colors hover:border-ring hover:bg-accent hover:text-accent-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <Plus className="size-4" />
            Add line
          </button>
          <dl className="ms-auto grid min-w-52 gap-1 text-sm">
            <div className="flex justify-between gap-6"><dt className="text-muted-foreground">Subtotal</dt><dd><Rolling value={sums.gross} currency={currency} /></dd></div>
            {showDiscount && <div className="flex justify-between gap-6"><dt className="text-muted-foreground">Discount</dt><dd className="text-success"><Rolling value={-sums.discount} currency={currency} /></dd></div>}
            <div className="flex justify-between gap-6"><dt className="text-muted-foreground">Tax</dt><dd><Rolling value={sums.tax} currency={currency} /></dd></div>
            <div className="flex justify-between gap-6 border-t pt-1.5 text-base font-semibold"><dt>Total</dt><dd><Rolling value={sums.total} currency={currency} /></dd></div>
          </dl>
        </div>
      </div>
    </div>
  );
}

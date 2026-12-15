// Customer categories: a manager for the tags you sort customers into. Each
// category is a row with a drag handle, a colour dot, the name, and how many
// customers use it. Drag a row by its handle to change the order (Alt + ↑/↓ on
// the handle does the same from the keyboard). Press the colour dot to pick
// from a palette, press the name or pencil to rename in place (Enter saves,
// Escape cancels), and add a new category at the bottom. Removing a category
// that still has customers asks first and shows how many are affected.
//
// Colours come from the theme chart tokens. Every control is a real button
// with a label; the inline editor is a plain text input. Counts are tabular.

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, Reorder, motion, useDragControls } from "motion/react";
import { Check, GripVertical, Pencil, Plus, Trash2 } from "lucide-react";

import { cn } from "@/lib/cn";

export type CustomerCategory = { id: string; name: string; color: number; count: number };

export type CustomerCategoriesProps = {
  defaultValue?: CustomerCategory[];
  onChange?: (categories: CustomerCategory[]) => void;
  /** Allow dragging rows to reorder. */
  sortable?: boolean;
  className?: string;
};

const SWATCHES = ["bg-chart-1", "bg-chart-2", "bg-chart-3", "bg-chart-4", "bg-chart-5", "bg-success", "bg-muted-foreground"];
const NAMES = ["Blue", "Teal", "Amber", "Magenta", "Red", "Green", "Grey"];

const DEFAULTS: CustomerCategory[] = [
  { id: "c1", name: "Contractors", color: 0, count: 84 },
  { id: "c2", name: "Fit-out specialists", color: 1, count: 37 },
  { id: "c3", name: "Housebuilders", color: 2, count: 12 },
  { id: "c4", name: "Walk-in retail", color: 3, count: 203 },
  { id: "c5", name: "Dormant", color: 6, count: 0 },
];

function Row({ cat, sortable, onPatch, onRemove, onMove }: { cat: CustomerCategory; sortable: boolean; onPatch: (p: Partial<CustomerCategory>) => void; onRemove: () => void; onMove: (d: -1 | 1) => void }) {
  const controls = useDragControls();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(cat.name);
  const [palette, setPalette] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLLIElement>(null);

  useEffect(() => {
    if (editing) {
      input.current?.focus();
      input.current?.select();
    }
  }, [editing]);
  useEffect(() => {
    if (!palette) return;
    const down = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setPalette(false);
    };
    document.addEventListener("pointerdown", down);
    return () => document.removeEventListener("pointerdown", down);
  }, [palette]);

  const save = () => {
    const n = draft.trim();
    if (n) onPatch({ name: n });
    else setDraft(cat.name);
    setEditing(false);
  };
  const icon = "flex size-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50";

  return (
    <Reorder.Item
      ref={root}
      value={cat}
      dragListener={false}
      dragControls={controls}
      layout="position"
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.12 } }}
      whileDrag={{ scale: 1.02, boxShadow: "0 12px 28px -10px oklch(0 0 0 / 0.3)", zIndex: 30 }}
      className="relative list-none rounded-xl border bg-card"
    >
      <div className="flex items-center gap-1 pe-1 ps-0.5">
        {sortable && (
          <button
            type="button"
            aria-label={`Reorder ${cat.name}. Alt plus up or down arrow also moves it.`}
            onPointerDown={(e) => controls.start(e)}
            onKeyDown={(e) => {
              if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
                e.preventDefault();
                onMove(e.key === "ArrowUp" ? -1 : 1);
              }
            }}
            className={cn(icon, "cursor-grab touch-none active:cursor-grabbing")}
          >
            <GripVertical className="size-4" />
          </button>
        )}
        <button type="button" aria-label={`Colour of ${cat.name}: ${NAMES[cat.color]}. Change colour`} aria-expanded={palette} onClick={() => setPalette((p) => !p)} className={icon}>
          <span className={cn("size-4 rounded-full ring-2 ring-background", SWATCHES[cat.color])} />
        </button>
        <div className="min-w-0 flex-1">
          {editing ? (
            <input
              ref={input}
              aria-label="Category name"
              value={draft}
              maxLength={32}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={save}
              onKeyDown={(e) => {
                if (e.key === "Enter") save();
                else if (e.key === "Escape") {
                  setDraft(cat.name);
                  setEditing(false);
                }
              }}
              className="h-9 w-full rounded-md border bg-background px-2 text-sm font-medium outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
            />
          ) : (
            <button type="button" onClick={() => { setDraft(cat.name); setEditing(true); }} className="block h-10 w-full truncate rounded-md px-2 text-start text-sm font-medium outline-none hover:bg-muted/60 focus-visible:ring-[3px] focus-visible:ring-ring/50">
              {cat.name}
            </button>
          )}
        </div>
        <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium tabular-nums text-muted-foreground" aria-label={`${cat.count} customers`}>{cat.count}</span>
        {!editing && <button type="button" aria-label={`Rename ${cat.name}`} onClick={() => { setDraft(cat.name); setEditing(true); }} className={icon}><Pencil className="size-4" /></button>}
        <button type="button" aria-label={`Delete ${cat.name}`} onClick={() => (cat.count > 0 ? setConfirm(true) : onRemove())} className={cn(icon, "hover:bg-destructive/10 hover:text-destructive")}><Trash2 className="size-4" /></button>
      </div>
      <AnimatePresence>
        {palette && (
          <motion.div role="group" aria-label="Colours" initial={{ opacity: 0, y: -4, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -4 }} transition={{ type: "spring", stiffness: 520, damping: 34 }} className="absolute start-10 top-full z-20 mt-1 flex gap-1 rounded-xl border bg-popover p-1.5 shadow-raised">
            {SWATCHES.map((s, i) => (
              <button key={s} type="button" aria-label={NAMES[i]} aria-pressed={cat.color === i} onClick={() => { onPatch({ color: i }); setPalette(false); }} className="flex size-10 items-center justify-center rounded-lg outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">
                <span className={cn("flex size-5 items-center justify-center rounded-full", s)}>{cat.color === i && <Check className="size-3 text-primary-foreground" />}</span>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence initial={false}>
        {confirm && (
          <motion.div role="alert" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-t px-3 py-2 text-xs">
              <span className="text-muted-foreground"><b className="text-foreground">{cat.count}</b> customers will become uncategorised.</span>
              <span className="flex gap-1.5">
                <button type="button" onClick={() => setConfirm(false)} className="h-9 rounded-md border px-3 font-medium outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50">Keep</button>
                <button type="button" onClick={onRemove} className="h-9 rounded-md bg-destructive px-3 font-medium text-primary-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">Delete</button>
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Reorder.Item>
  );
}

export function CustomerCategories({ defaultValue = DEFAULTS, onChange, sortable = true, className }: CustomerCategoriesProps) {
  const [cats, setCats] = useState(defaultValue);
  const [name, setName] = useState("");
  const seq = useRef(100);
  const set = (next: CustomerCategory[]) => {
    setCats(next);
    onChange?.(next);
  };
  const add = () => {
    const n = name.trim();
    if (!n) return;
    set([...cats, { id: `c${seq.current++}`, name: n, color: cats.length % 5, count: 0 }]);
    setName("");
  };
  const total = cats.reduce((a, c) => a + c.count, 0);

  return (
    <div className={cn("w-full max-w-sm rounded-2xl border bg-card p-3 shadow-card", className)}>
      <div className="mb-2 flex items-center justify-between px-1">
        <h3 className="text-sm font-semibold">Customer categories</h3>
        <span className="text-xs text-muted-foreground tabular-nums">{total} customers</span>
      </div>
      <Reorder.Group axis="y" values={cats} onReorder={set} as="ul" className="m-0 grid list-none gap-1.5 p-0">
        <AnimatePresence initial={false}>
          {cats.map((c, i) => (
            <Row
              key={c.id}
              cat={c}
              sortable={sortable}
              onPatch={(p) => set(cats.map((x) => (x.id === c.id ? { ...x, ...p } : x)))}
              onRemove={() => set(cats.filter((x) => x.id !== c.id))}
              onMove={(d) => {
                const j = i + d;
                if (j < 0 || j >= cats.length) return;
                const next = cats.slice();
                [next[i], next[j]] = [next[j], next[i]];
                set(next);
              }}
            />
          ))}
        </AnimatePresence>
      </Reorder.Group>
      <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <input aria-label="New category name" value={name} maxLength={32} onChange={(e) => setName(e.target.value)} placeholder="New category" className="h-10 min-w-0 flex-1 rounded-lg border bg-background px-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50" />
        <button type="submit" disabled={!name.trim()} className="flex h-10 items-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-40">
          <Plus className="size-4" /> Add
        </button>
      </form>
    </div>
  );
}

// Task checklist: a nested checklist with a progress ring in the header.
// Ticking a parent ticks all of its sub-items; ticking sub-items fills the
// parent's box with a partial dash, then a check when the last one is done.
// The ring animates to the overall percentage and turns green at 100%.
// Type in the bottom field and press Enter to add; the small "+" on a row adds
// a sub-item under it. Grab the handle and drag to reorder (items and
// sub-items reorder within their own list), or focus the handle and press
// Alt + Up / Down.
//
// Accessibility: each box is role="checkbox" (aria-checked "mixed" for a
// partly done parent); the progress ring has role="progressbar".

import { useRef, useState } from "react";
import { AnimatePresence, Reorder, motion, useDragControls } from "motion/react";
import { Check, GripVertical, Minus, Plus, X } from "lucide-react";

import { cn } from "@/lib/cn";

export type ChecklistItem = { id: string; text: string; done: boolean; children?: ChecklistItem[] };

export type TaskChecklistProps = {
  items?: ChecklistItem[];
  defaultItems?: ChecklistItem[];
  onChange?: (items: ChecklistItem[]) => void;
  title?: string;
  /** Ring diameter in px. */
  ringSize?: number;
  /** Allow sub-items. */
  nested?: boolean;
  className?: string;
};

const uid = () => `c${Math.random().toString(36).slice(2, 9)}`;

function Ring({ value, size }: { value: number; size: number }) {
  const r = (size - 6) / 2;
  const c = 2 * Math.PI * r;
  const full = value >= 1;
  return (
    <div role="progressbar" aria-label="Checklist progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)} className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={4} className="stroke-muted" />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={4}
          strokeLinecap="round"
          strokeDasharray={c}
          animate={{ strokeDashoffset: c * (1 - value) }}
          initial={false}
          transition={{ type: "spring", stiffness: 120, damping: 20 }}
          className={cn("transition-[stroke] duration-300", full ? "stroke-success" : "stroke-primary")}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[11px] font-semibold tabular-nums">{Math.round(value * 100)}%</span>
    </div>
  );
}

function Box({ state, label, onClick }: { state: boolean | "mixed"; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={state}
      aria-label={label}
      onClick={onClick}
      className={cn(
        "flex size-6 shrink-0 items-center justify-center rounded-md border-[1.5px] transition-[background-color,border-color,transform] duration-150 active:scale-90 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
        state ? "border-primary bg-primary text-primary-foreground" : "border-input hover:border-muted-foreground",
      )}
    >
      <AnimatePresence initial={false} mode="wait">
        {state === true && (
          <motion.span key="c" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={{ type: "spring", stiffness: 600, damping: 26 }}>
            <Check className="size-3.5" strokeWidth={3} />
          </motion.span>
        )}
        {state === "mixed" && (
          <motion.span key="m" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}>
            <Minus className="size-3.5" strokeWidth={3} />
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}

function Row({
  item,
  nested,
  siblings,
  onPatch,
  onRemove,
  onMove,
  children,
}: {
  item: ChecklistItem;
  nested: boolean;
  siblings: number;
  onPatch: (patch: Partial<ChecklistItem>) => void;
  onRemove: () => void;
  onMove: (dir: -1 | 1) => void;
  children?: React.ReactNode;
}) {
  const controls = useDragControls();
  const kids = item.children ?? [];
  const doneKids = kids.filter((k) => k.done).length;
  const state: boolean | "mixed" = kids.length ? (doneKids === kids.length ? true : doneKids > 0 ? "mixed" : false) : item.done;

  return (
    <Reorder.Item
      value={item}
      dragListener={false}
      dragControls={controls}
      layout="position"
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ type: "spring", stiffness: 500, damping: 40 }}
      whileDrag={{ scale: 1.02, boxShadow: "0 12px 28px -10px oklch(0 0 0 / 0.3)", zIndex: 30 }}
      className="relative list-none rounded-lg bg-card"
    >
      <div className="group flex min-h-10 items-center gap-1.5 rounded-lg ps-0.5 pe-1 hover:bg-muted/50">
        <button
          type="button"
          aria-label={`Reorder ${item.text}. Alt plus arrow keys also work.`}
          onPointerDown={(e) => controls.start(e)}
          onKeyDown={(e) => {
            if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
              e.preventDefault();
              onMove(e.key === "ArrowUp" ? -1 : 1);
            }
          }}
          disabled={siblings < 2}
          className="flex size-8 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground/40 transition-colors hover:text-muted-foreground active:cursor-grabbing disabled:opacity-0 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <GripVertical className="size-4" />
        </button>
        <Box
          state={state}
          label={item.text}
          onClick={() => {
            const to = state !== true;
            onPatch(kids.length ? { done: to, children: kids.map((k) => ({ ...k, done: to })) } : { done: to });
          }}
        />
        <span className={cn("min-w-0 flex-1 truncate ps-1 text-sm transition-colors", state === true && "text-muted-foreground line-through decoration-muted-foreground/50")}>{item.text}</span>
        {kids.length > 0 && <span className="text-[11px] tabular-nums text-muted-foreground">{doneKids}/{kids.length}</span>}
        {nested && (
          <button
            type="button"
            aria-label={`Add a sub-item to ${item.text}`}
            onClick={() => onPatch({ children: [...kids, { id: uid(), text: "", done: false }] })}
            className="flex size-8 items-center justify-center rounded-md text-muted-foreground opacity-0 transition-opacity hover:bg-muted hover:text-foreground focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 group-hover:opacity-100 max-sm:opacity-100"
          >
            <Plus className="size-4" />
          </button>
        )}
        <button
          type="button"
          aria-label={`Remove ${item.text}`}
          onClick={onRemove}
          className="flex size-8 items-center justify-center rounded-md text-muted-foreground opacity-0 transition-opacity hover:bg-destructive/10 hover:text-destructive focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 group-hover:opacity-100 max-sm:opacity-100"
        >
          <X className="size-4" />
        </button>
      </div>
      {children}
    </Reorder.Item>
  );
}

export function TaskChecklist({ items: controlled, defaultItems = [], onChange, title = "Checklist", ringSize = 44, nested = true, className }: TaskChecklistProps) {
  const [inner, setInner] = useState(defaultItems);
  const items = controlled ?? inner;
  const set = (next: ChecklistItem[]) => {
    setInner(next);
    onChange?.(next);
  };
  const [draft, setDraft] = useState("");
  const input = useRef<HTMLInputElement>(null);

  // Empty-text sub-items are "new" rows waiting for a name; they are not counted until named.
  const leaves = items.flatMap((i) => (i.children?.length ? i.children.filter((c) => c.text) : [i]));
  const progress = leaves.length ? leaves.filter((l) => l.done).length / leaves.length : 0;

  const patch = (id: string, p: Partial<ChecklistItem>) => set(items.map((i) => (i.id === id ? { ...i, ...p } : i)));
  const swap = (list: ChecklistItem[], id: string, dir: -1 | 1) => {
    const at = list.findIndex((i) => i.id === id);
    const to = at + dir;
    if (to < 0 || to >= list.length) return list;
    const next = [...list];
    [next[at], next[to]] = [next[to], next[at]];
    return next;
  };

  return (
    <section aria-label={title} className={cn("w-full rounded-2xl border bg-card p-3 shadow-card", className)}>
      <header className="mb-2 flex items-center gap-3 px-1">
        <Ring value={progress} size={ringSize} />
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold">{title}</h3>
          <p className="text-xs text-muted-foreground">
            {progress === 1 && leaves.length ? "All done. Nice work." : `${leaves.filter((l) => l.done).length} of ${leaves.length} complete`}
          </p>
        </div>
      </header>

      <Reorder.Group axis="y" values={items} onReorder={set} className="space-y-0.5">
        <AnimatePresence initial={false}>
          {items.map((item) => (
            <Row
              key={item.id}
              item={item}
              nested={nested}
              siblings={items.length}
              onPatch={(p) => patch(item.id, p)}
              onRemove={() => set(items.filter((i) => i.id !== item.id))}
              onMove={(dir) => set(swap(items, item.id, dir))}
            >
              {!!item.children?.length && (
                <Reorder.Group axis="y" values={item.children} onReorder={(children) => patch(item.id, { children })} className="ms-7 space-y-0.5 border-s ps-1">
                  <AnimatePresence initial={false}>
                    {item.children.map((child) =>
                      child.text === "" ? (
                        <li key={child.id} className="list-none">
                          <input
                            autoFocus
                            aria-label={`New sub-item under ${item.text}`}
                            placeholder="Sub-item, Enter to add"
                            onBlur={(e) => {
                              const text = e.currentTarget.value.trim();
                              patch(item.id, { children: item.children!.flatMap((c) => (c.id !== child.id ? [c] : text ? [{ ...c, text }] : [])) });
                            }}
                            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                            className="my-1 h-8 w-full rounded-md border bg-background px-2 text-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                          />
                        </li>
                      ) : (
                        <Row
                          key={child.id}
                          item={child}
                          nested={false}
                          siblings={item.children!.length}
                          onPatch={(p) => {
                            const children = item.children!.map((c) => (c.id === child.id ? { ...c, ...p } : c));
                            patch(item.id, { children, done: children.every((c) => c.done) });
                          }}
                          onRemove={() => patch(item.id, { children: item.children!.filter((c) => c.id !== child.id) })}
                          onMove={(dir) => patch(item.id, { children: swap(item.children!, child.id, dir) })}
                        />
                      ),
                    )}
                  </AnimatePresence>
                </Reorder.Group>
              )}
            </Row>
          ))}
        </AnimatePresence>
      </Reorder.Group>

      <form
        className="mt-2 flex items-center gap-2 border-t pt-2"
        onSubmit={(e) => {
          e.preventDefault();
          const text = draft.trim();
          if (!text) return;
          set([...items, { id: uid(), text, done: false }]);
          setDraft("");
          input.current?.focus();
        }}
      >
        <Plus className="ms-2 size-4 shrink-0 text-muted-foreground" aria-hidden />
        <input
          ref={input}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Add an item, press Enter"
          aria-label="Add an item"
          className="h-10 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/70 focus-visible:ring-[3px] focus-visible:ring-ring/50 rounded-md px-1"
        />
      </form>
    </section>
  );
}

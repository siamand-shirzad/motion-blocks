// Todo list: a working list, not a pile of bricks. Type a task and press
// Enter; it springs into the open group. Checking a row strikes the title
// from the start edge and moves it into Done. Done can be folded, and
// "Clear done" removes that group. Open rows drag to reorder, and Alt+Up /
// Alt+Down does the same from the keyboard. Each box is a checkbox button.
// Adds, checks and clears are announced.

import { useId, useState } from "react";
import { AnimatePresence, Reorder, motion, useReducedMotion } from "motion/react";
import { Check, GripVertical } from "lucide-react";

import { cn } from "@/lib/cn";

export type TodoItem = { id: string; title: string; done: boolean };

export type TodoListProps = {
  defaultItems?: TodoItem[];
  onChange?: (items: TodoItem[]) => void;
  /** How lively a row lands, 0 (none) to 100. */
  bounce?: number;
  className?: string;
};

const SEED: TodoItem[] = [
  { id: "t1", title: "Confirm the Harbor Lofts delivery window", done: false },
  { id: "t2", title: "Send the revised stud quote", done: false },
  { id: "t3", title: "Photograph the new ceiling tiles", done: true },
  { id: "t4", title: "Cycle count, aisle 4", done: false },
];

let seq = 0;
const nid = () => `td${Date.now().toString(36)}${(seq++).toString(36)}`;

export function TodoList({ defaultItems = SEED, onChange, bounce = 28, className }: TodoListProps) {
  const inputId = useId();
  const reduced = useReducedMotion();
  const [items, setItems] = useState(defaultItems);
  const [draft, setDraft] = useState("");
  const [showDone, setShowDone] = useState(true);
  const [msg, setMsg] = useState("");
  const spring = reduced ? { duration: 0 } : { type: "spring" as const, stiffness: 460, damping: Math.max(18, 36 - bounce * 0.16) };
  const open = items.filter((item) => !item.done);
  const done = items.filter((item) => item.done);

  const commit = (next: TodoItem[], message: string) => {
    setItems(next);
    onChange?.(next);
    setMsg(message);
  };
  const add = () => {
    const title = draft.trim().replace(/\s+/g, " ");
    if (!title) return;
    setDraft("");
    commit([{ id: nid(), title, done: false }, ...items], `Added ${title}`);
  };
  const toggle = (id: string) => {
    const item = items.find((row) => row.id === id);
    if (!item) return;
    const next = items.map((row) => (row.id === id ? { ...row, done: !row.done } : row));
    commit(next, item.done ? `Reopened ${item.title}` : `Completed ${item.title}`);
  };
  const reorder = (nextOpen: TodoItem[]) => commit([...nextOpen, ...done], "");
  const move = (id: string, dir: -1 | 1) => {
    const i = open.findIndex((row) => row.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= open.length) return;
    const next = [...open];
    const [row] = next.splice(i, 1);
    next.splice(j, 0, row!);
    reorder(next);
  };

  return (
    <div className={cn("flex w-full max-w-md flex-col gap-3", className)}>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <label className="sr-only" htmlFor={inputId}>New task</label>
        <input
          id={inputId}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Add a task"
          className="h-10 min-w-0 flex-1 rounded-xl border bg-card px-3 text-sm shadow-card outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        />
        <button type="submit" className="h-10 rounded-xl bg-foreground px-3 text-sm font-medium text-background focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
          Add
        </button>
      </form>

      <Reorder.Group axis="y" values={open} onReorder={reorder} className="flex flex-col gap-1.5" aria-label="Open tasks">
        <AnimatePresence initial={false}>
          {open.map((item) => (
            <Reorder.Item key={item.id} value={item} transition={spring} className="flex items-center gap-2 rounded-xl border bg-card px-2 py-1.5 shadow-card">
              <span aria-hidden className="cursor-grab text-muted-foreground active:cursor-grabbing"><GripVertical className="size-4" /></span>
              <button
                type="button"
                role="checkbox"
                aria-checked={false}
                aria-label={item.title}
                onClick={() => toggle(item.id)}
                onKeyDown={(e) => {
                  if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
                    e.preventDefault();
                    move(item.id, e.key === "ArrowUp" ? -1 : 1);
                  }
                }}
                className="flex min-w-0 flex-1 items-center gap-2 rounded-lg py-1 text-start focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                <span className="flex size-5 shrink-0 items-center justify-center rounded-md border-2 border-muted-foreground/40" />
                <span className="min-w-0 flex-1 truncate text-sm">{item.title}</span>
              </button>
            </Reorder.Item>
          ))}
        </AnimatePresence>
      </Reorder.Group>
      {open.length === 0 && <p className="rounded-xl border border-dashed px-3 py-4 text-center text-sm text-muted-foreground">Nothing open.</p>}

      <div className="flex items-center justify-between gap-2">
        <button type="button" aria-expanded={showDone} onClick={() => setShowDone((v) => !v)} className="text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
          Done · {done.length}
        </button>
        {done.length > 0 && (
          <button type="button" onClick={() => commit(open, "Cleared completed tasks")} className="text-xs font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
            Clear done
          </button>
        )}
      </div>
      <AnimatePresence initial={false}>
        {showDone && done.length > 0 && (
          <motion.ul initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={spring} className="flex flex-col gap-1 overflow-hidden">
            {done.map((item) => (
              <li key={item.id}>
                <button type="button" role="checkbox" aria-checked onClick={() => toggle(item.id)} aria-label={`Reopen ${item.title}`} className="flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-start text-sm text-muted-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                  <span className="flex size-5 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground"><Check className="size-3" /></span>
                  <span className="min-w-0 flex-1 truncate line-through decoration-from-font">{item.title}</span>
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
      <p role="status" className="sr-only">{msg}</p>
    </div>
  );
}

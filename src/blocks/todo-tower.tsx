// Todo tower: tasks stacked like bricks. Add a task and its brick drops onto
// the top of the tower with a bounce; press a brick to finish it, and it flashes
// a tick, pops out, and everything above it settles down into the gap. Bricks
// are real buttons ("Complete …"), the field is a labelled input that adds on
// Enter, and each add or completion is announced politely. When the tower is
// full, Add is disabled until something is done. Works the same in RTL.

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Plus } from "lucide-react";

import { cn } from "@/lib/cn";

export type TowerTask = { id: string; text: string };

export type TodoTowerProps = {
  defaultTasks?: TowerTask[];
  onComplete?: (task: TowerTask) => void;
  /** Most bricks the tower holds. */
  max?: number;
  /** Brick height in px. */
  brick?: number;
  /** How bouncy a brick lands, 0 to 100. */
  bounce?: number;
  /** Random tilt of each brick, in degrees. */
  wobble?: number;
  className?: string;
};

const DEFAULT_TASKS: TowerTask[] = [
  { id: "t1", text: "Book van for Friday" },
  { id: "t2", text: "Reply to Sam" },
  { id: "t3", text: "Order tile samples" },
];
const TONES = [1, 2, 3, 4, 5];

/** A stable pseudo-random number in [-1, 1] from an id, so tilts don't jump on re-render. */
const jitter = (id: string) => {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) | 0;
  return ((h % 1000) / 1000) * (h % 2 ? 1 : -1);
};

export function TodoTower({ defaultTasks = DEFAULT_TASKS, onComplete, max = 4, brick = 40, bounce = 50, wobble = 1.5, className }: TodoTowerProps) {
  // Newest last: the end of the array is the top of the tower.
  const [tasks, setTasks] = useState(() => defaultTasks.slice().reverse());
  const [draft, setDraft] = useState("");
  const [done, setDone] = useState<string | null>(null);
  const [announce, setAnnounce] = useState("");
  const timer = useRef<number | undefined>(undefined);
  const count = useRef(0);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const full = tasks.length >= max;
  const add = () => {
    const text = draft.trim();
    if (!text || full) return;
    count.current += 1;
    setTasks((t) => [...t, { id: `new-${count.current}-${text}`, text }]);
    setDraft("");
    setAnnounce(`Added ${text}`);
  };
  const complete = (task: TowerTask) => {
    if (done) return;
    setDone(task.id);
    timer.current = window.setTimeout(() => {
      setTasks((t) => t.filter((x) => x.id !== task.id));
      setDone(null);
      setAnnounce(`Completed ${task.text}`);
      onComplete?.(task);
      // The pressed brick is going away; keep keyboard focus in the widget.
      const active = document.activeElement;
      if (active instanceof HTMLElement && active.dataset.task === task.id) input.current?.focus();
    }, 320);
  };

  const landing = { type: "spring" as const, stiffness: 520, damping: Math.max(9, 36 - bounce * 0.27), mass: 0.9 };

  return (
    <div className={cn("flex w-72 flex-col gap-3", className)}>
      <ul aria-label="Tasks" className="flex flex-col-reverse items-center justify-start gap-1" style={{ height: max * (brick + 4) }}>
        <AnimatePresence initial={false}>
          {tasks.map((task, i) => {
            const j = jitter(task.id);
            const tone = `var(--chart-${TONES[Math.min(4, Math.floor(Math.abs(j) * 5))]})`;
            const isDone = done === task.id;
            return (
              <motion.li
                key={task.id}
                layout
                initial={{ y: -(max * brick + 40), opacity: 0, rotate: j * wobble * 4 }}
                animate={{ y: 0, opacity: 1, rotate: j * wobble, scale: isDone ? 1.05 : 1 }}
                exit={{ scale: 0.6, opacity: 0, transition: { duration: 0.2 } }}
                transition={landing}
                style={{ width: `${Math.min(100, 58 + task.text.length * 1.6)}%`, zIndex: i }}
              >
                <motion.button
                  type="button"
                  aria-label={`Complete ${task.text}`}
                  data-task={task.id}
                  onClick={() => complete(task)}
                  whileTap={{ scale: 0.96 }}
                  style={{
                    height: brick,
                    background: isDone ? "var(--success)" : `color-mix(in oklch, ${tone} 22%, var(--card))`,
                    borderColor: isDone ? "var(--success)" : `color-mix(in oklch, ${tone} 45%, var(--border))`,
                    color: isDone ? "var(--card)" : undefined,
                  }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-medium shadow-card transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  {isDone && (
                    <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 600, damping: 18 }}>
                      <Check className="size-3.5" strokeWidth={3} />
                    </motion.span>
                  )}
                  <span className="truncate">{task.text}</span>
                </motion.button>
              </motion.li>
            );
          })}
        </AnimatePresence>
        {tasks.length === 0 && <li className="my-auto text-sm text-muted-foreground">Nothing left. Nice work.</li>}
      </ul>
      <div className="h-px w-full bg-border" aria-hidden />
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <input
          value={draft}
          ref={input}
          onChange={(e) => setDraft(e.target.value)}
          aria-label="New task"
          placeholder={full ? "Tower is full" : "Add a task…"}
          maxLength={40}
          className="h-10 min-w-0 flex-1 rounded-xl border bg-card px-3 text-sm shadow-card outline-none placeholder:text-muted-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
        />
        <motion.button
          type="submit"
          disabled={full || !draft.trim()}
          whileTap={{ scale: 0.94 }}
          aria-label="Add task"
          className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-card disabled:opacity-40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <Plus className="size-4" />
        </motion.button>
      </form>
      <p className="sr-only" aria-live="polite">{announce}</p>
    </div>
  );
}

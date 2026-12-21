// Drag split list: two compact buckets ("Today" and "Later") where tasks can
// be dragged between columns or tapped across with a single accessible move
// button. Shared layout animations glide every card into its new slot.
// Uses container queries (@container) so it stacks cleanly in narrow previews
// and sits side-by-side when given room. Logical spacing mirrors in RTL.

import { useState } from "react";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "motion/react";
import { ArrowLeftRight, GripVertical } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

export type SplitBucket = "today" | "later";

export type SplitTask = {
  id: string;
  title: string;
  bucket: SplitBucket;
};

export type DragSplitListProps = {
  defaultTasks?: SplitTask[];
  onChange?: (tasks: SplitTask[]) => void;
  bounce?: number;
  corner?: number;
  sound?: boolean;
  className?: string;
};

const SEED_TASKS: SplitTask[] = [
  { id: "t1", title: "Ship mobile sheet fix", bucket: "today" },
  { id: "t2", title: "Review RTL swipe pass", bucket: "today" },
  { id: "t3", title: "Trim demo bundle", bucket: "later" },
  { id: "t4", title: "Audit focus rings", bucket: "later" },
];

const BUCKETS: { id: SplitBucket; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "later", label: "Later" },
];

export function DragSplitList({
  defaultTasks = SEED_TASKS,
  onChange,
  bounce = 28,
  corner = 18,
  sound = true,
  className,
}: DragSplitListProps) {
  const reduced = useReducedMotion();
  const [tasks, setTasks] = useState<SplitTask[]>(defaultTasks);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overBucket, setOverBucket] = useState<SplitBucket | null>(null);
  const [announcement, setAnnouncement] = useState("");

  const spring = reduced
    ? { duration: 0.08 }
    : { type: "spring" as const, stiffness: 420 + bounce * 1.4, damping: Math.max(18, 34 - bounce * 0.16) };

  const moveTask = (id: string, target: SplitBucket) => {
    setTasks((current) => {
      const task = current.find((item) => item.id === id);
      if (!task || task.bucket === target) return current;
      const next = current.map((item) => (item.id === id ? { ...item, bucket: target } : item));
      onChange?.(next);
      setAnnouncement(`Moved ${task.title} to ${target === "today" ? "Today" : "Later"}`);
      if (sound) playSound("drop");
      return next;
    });
  };

  return (
    <div className={cn("@container w-full max-w-md", className)}>
      <LayoutGroup>
        <div className="grid grid-cols-1 gap-2.5 @sm:grid-cols-2">
          {BUCKETS.map((bucket) => {
            const items = tasks.filter((task) => task.bucket === bucket.id);
            const activeDrop = overBucket === bucket.id;
            return (
              <section
                key={bucket.id}
                aria-label={bucket.label}
                style={{ borderRadius: corner }}
                onDragOver={(event) => {
                  event.preventDefault();
                  if (overBucket !== bucket.id) setOverBucket(bucket.id);
                }}
                onDragLeave={() => {
                  if (overBucket === bucket.id) setOverBucket(null);
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  const id = event.dataTransfer.getData("text/plain") || dragId;
                  if (id) moveTask(id, bucket.id);
                  setDragId(null);
                  setOverBucket(null);
                }}
                className={cn(
                  "flex min-h-[9.5rem] flex-col gap-2 border bg-muted/40 p-2.5 transition-colors",
                  activeDrop && "border-primary/60 bg-primary/5",
                )}
              >
                <div className="flex items-center justify-between px-1">
                  <h3 className="text-xs font-semibold text-foreground">{bucket.label}</h3>
                  <span className="rounded-full bg-background px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground tabular-nums">
                    {items.length}
                  </span>
                </div>

                <div className="flex flex-col gap-1.5">
                  <AnimatePresence initial={false}>
                    {items.map((task) => {
                      const other: SplitBucket = bucket.id === "today" ? "later" : "today";
                      return (
                        <motion.div
                          key={task.id}
                          layout
                          layoutId={`split-${task.id}`}
                          initial={{ opacity: 0, scale: 0.96 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.96 }}
                          transition={spring}
                          draggable
                          onDragStart={(event) => {
                            const dataTransfer = (event as unknown as DragEvent).dataTransfer;
                            dataTransfer?.setData("text/plain", task.id);
                            setDragId(task.id);
                            if (sound) playSound("press");
                          }}
                          onDragEnd={() => {
                            setDragId(null);
                            setOverBucket(null);
                          }}
                          className={cn(
                            "flex cursor-grab items-center gap-1.5 rounded-xl border bg-card px-2 py-2 text-card-foreground shadow-card active:cursor-grabbing",
                            dragId === task.id && "opacity-60",
                          )}
                        >
                          <GripVertical aria-hidden className="size-3.5 shrink-0 text-muted-foreground/70" />
                          <span className="min-w-0 flex-1 truncate text-xs font-medium">{task.title}</span>
                          <button
                            type="button"
                            onClick={() => moveTask(task.id, other)}
                            aria-label={`Move ${task.title} to ${other === "today" ? "Today" : "Later"}`}
                            className="flex size-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                          >
                            <ArrowLeftRight className="size-3.5" />
                          </button>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                  {!items.length ? (
                    <p className="rounded-xl border border-dashed px-2 py-4 text-center text-[11px] text-muted-foreground">
                      Drop a task here
                    </p>
                  ) : null}
                </div>
              </section>
            );
          })}
        </div>
      </LayoutGroup>

      <span className="sr-only" aria-live="polite">
        {announcement}
      </span>
    </div>
  );
}

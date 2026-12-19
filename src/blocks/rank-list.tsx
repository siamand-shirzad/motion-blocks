// Rank list: a drag-to-rank podium list where position matters. Drag any row (or use
// its Up / Down buttons) to reorder; the top slots highlight with semantic podium badges
// and each moved row shows a subtle delta pill (+2 / -1) comparing against the starting
// order. Reset restores the original ranking with a spring glide.
// Accessibility: real buttons for move up, move down and reset; Alt+ArrowUp / Alt+ArrowDown
// reorder from a focused row; a polite live region announces every rank change.

import { useMemo, useState } from "react";
import { AnimatePresence, Reorder, motion, useReducedMotion } from "motion/react";
import { ArrowDown, ArrowUp, GripVertical, RotateCcw, Trophy } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

export type RankItem = {
  id: string;
  title: string;
  subtitle?: string;
};

export type RankListProps = {
  title?: string;
  defaultItems?: RankItem[];
  onChange?: (items: RankItem[]) => void;
  /** Number of top slots given podium badge styling. */
  podiumLimit?: number;
  /** Show +N / -N movement badges compared to the starting order. */
  showDelta?: boolean;
  /** Spring bounciness from 0 to 100. */
  bounce?: number;
  corner?: number;
  sound?: boolean;
  className?: string;
};

const SEED: RankItem[] = [
  { id: "r1", title: "Offline sync queue", subtitle: "Reliability · Q1" },
  { id: "r2", title: "Keyboard command bar", subtitle: "Speed · Q1" },
  { id: "r3", title: "Shared canvas links", subtitle: "Growth · Q2" },
  { id: "r4", title: "Weekly digest emails", subtitle: "Retention · Q2" },
  { id: "r5", title: "CSV bulk importer", subtitle: "Onboarding · Q2" },
];

export function RankList({
  title = "Sprint priorities",
  defaultItems = SEED,
  onChange,
  podiumLimit = 3,
  showDelta = true,
  bounce = 32,
  corner = 20,
  sound = true,
  className,
}: RankListProps) {
  const reduced = useReducedMotion();
  const [items, setItems] = useState<RankItem[]>(defaultItems);
  const [announcement, setAnnouncement] = useState("");

  const initialIndex = useMemo(() => {
    const map = new Map<string, number>();
    defaultItems.forEach((item, i) => map.set(item.id, i));
    return map;
  }, [defaultItems]);

  const spring = reduced
    ? { duration: 0.12 }
    : { type: "spring" as const, stiffness: 420 + bounce * 1.8, damping: Math.max(18, 34 - bounce * 0.14) };

  const dirty = items.some((item, i) => item.id !== defaultItems[i]?.id);

  const commit = (next: RankItem[], message: string, sfx?: "tick" | "drop" | "refresh", ratio = 0.5) => {
    setItems(next);
    onChange?.(next);
    setAnnouncement(message);
    if (sound && sfx) playSound(sfx, ratio);
  };

  const handleReorder = (next: RankItem[]) => {
    const changed = next.some((item, i) => item.id !== items[i]?.id);
    if (!changed) return;
    setItems(next);
    onChange?.(next);
    if (sound) playSound("tick", 0.55);
  };

  const move = (id: string, dir: -1 | 1) => {
    const idx = items.findIndex((i) => i.id === id);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= items.length) return;
    const next = [...items];
    const [row] = next.splice(idx, 1);
    next.splice(target, 0, row!);
    const ratio = 1 - target / Math.max(1, items.length - 1);
    commit(next, `Moved ${row!.title} to rank ${target + 1} of ${items.length}`, "tick", ratio);
  };

  const reset = () => {
    commit(defaultItems, "Ranking reset to starting order", "refresh");
  };

  const badgeTone = (rank: number) => {
    if (rank >= podiumLimit) return "bg-muted text-muted-foreground";
    if (rank === 0) return "bg-primary text-primary-foreground shadow-card";
    if (rank === 1) return "bg-chart-2 text-primary-foreground";
    return "bg-chart-3 text-foreground";
  };

  return (
    <div style={{ borderRadius: corner }} className={cn("w-full max-w-sm border bg-card p-4 shadow-card", className)}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Trophy className="size-3.5" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold tracking-tight text-foreground">{title}</p>
            <p className="text-[11px] text-muted-foreground">Drag rows or use arrows to rank</p>
          </div>
        </div>
        <button
          type="button"
          onClick={reset}
          disabled={!dirty}
          aria-label="Reset ranking"
          className="inline-flex min-h-9 items-center gap-1 rounded-lg border bg-background px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-35 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <RotateCcw className="size-3" />
          Reset
        </button>
      </div>

      <Reorder.Group axis="y" values={items} onReorder={handleReorder} className="flex flex-col gap-1.5" aria-label={title}>
        {items.map((item, idx) => {
          const origin = initialIndex.get(item.id) ?? idx;
          const delta = origin - idx;
          const isPodium = idx < podiumLimit;

          return (
            <Reorder.Item
              key={item.id}
              value={item}
              layout={reduced ? undefined : true}
              transition={spring}
              whileDrag={reduced ? undefined : { scale: 1.025, zIndex: 20, boxShadow: "var(--raised-shadow)" }}
              onDragEnd={() => {
                setAnnouncement(`${item.title} is now rank ${idx + 1}`);
                if (sound) playSound("drop");
              }}
              onKeyDown={(e) => {
                if (e.altKey && e.key === "ArrowUp") {
                  e.preventDefault();
                  move(item.id, -1);
                } else if (e.altKey && e.key === "ArrowDown") {
                  e.preventDefault();
                  move(item.id, 1);
                }
              }}
              className={cn(
                "group relative flex cursor-grab items-center gap-2.5 rounded-xl border px-2.5 py-2 transition-colors active:cursor-grabbing",
                isPodium ? "border-primary/20 bg-primary/[0.03]" : "bg-background",
              )}
            >
              <span aria-hidden className="text-muted-foreground/60 transition-colors group-hover:text-muted-foreground">
                <GripVertical className="size-4" />
              </span>

              <motion.span
                key={`${item.id}-${idx}`}
                initial={reduced ? false : { scale: 0.78 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 520, damping: 24 }}
                dir="ltr"
                className={cn("flex size-7 shrink-0 items-center justify-center rounded-lg text-xs font-semibold tabular-nums", badgeTone(idx))}
              >
                {idx + 1}
              </motion.span>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-sm font-medium text-foreground">{item.title}</span>
                  <AnimatePresence mode="popLayout">
                    {showDelta && delta !== 0 && (
                      <motion.span
                        key={delta}
                        initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.75 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.75 }}
                        transition={{ duration: 0.16 }}
                        dir="ltr"
                        className={cn(
                          "shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
                          delta > 0 ? "bg-success/15 text-success" : "bg-destructive/15 text-destructive",
                        )}
                      >
                        {delta > 0 ? `+${delta}` : delta}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </div>
                {item.subtitle && <p className="truncate text-[11px] text-muted-foreground">{item.subtitle}</p>}
              </div>

              <div className="flex shrink-0 items-center gap-0.5">
                <button
                  type="button"
                  aria-label={`Move ${item.title} up`}
                  disabled={idx === 0}
                  onClick={() => move(item.id, -1)}
                  className="relative flex size-7 items-center justify-center rounded-lg text-muted-foreground after:absolute after:-inset-1.5 after:content-[''] hover:bg-muted hover:text-foreground disabled:opacity-25 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  <ArrowUp className="size-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={`Move ${item.title} down`}
                  disabled={idx === items.length - 1}
                  onClick={() => move(item.id, 1)}
                  className="relative flex size-7 items-center justify-center rounded-lg text-muted-foreground after:absolute after:-inset-1.5 after:content-[''] hover:bg-muted hover:text-foreground disabled:opacity-25 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  <ArrowDown className="size-3.5" />
                </button>
              </div>
            </Reorder.Item>
          );
        })}
      </Reorder.Group>

      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>
    </div>
  );
}

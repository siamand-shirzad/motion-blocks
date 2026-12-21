// Swipe week pager: a compact week agenda whose day strip can be dragged
// sideways to move between weeks, with arrows and a Today shortcut for
// keyboard and pointer users. Direction mirrors in RTL.
// Accessibility: real prev/next/today buttons, day buttons with aria-pressed,
// and a polite live region announcing the visible week.

import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CalendarDays, ChevronLeft, ChevronRight, Circle } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

export type WeekEvent = {
  id: string;
  day: number;
  time: string;
  title: string;
  tone?: "primary" | "success" | "warning";
};

export type SwipeWeekPagerProps = {
  /** Any date inside the first visible week. */
  anchor?: Date;
  events?: WeekEvent[];
  onWeekChange?: (start: Date) => void;
  bounce?: number;
  corner?: number;
  sound?: boolean;
  className?: string;
};

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const SEED_EVENTS: WeekEvent[] = [
  { id: "e1", day: 0, time: "09:30", title: "Design standup", tone: "primary" },
  { id: "e2", day: 0, time: "14:00", title: "Swipe gesture review", tone: "success" },
  { id: "e3", day: 2, time: "11:00", title: "Prototype critique", tone: "warning" },
  { id: "e4", day: 2, time: "16:30", title: "RTL QA pass", tone: "primary" },
  { id: "e5", day: 4, time: "10:00", title: "Weekly demo", tone: "success" },
];

function startOfWeek(date: Date) {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  const day = copy.getDay();
  const delta = (day + 6) % 7;
  copy.setDate(copy.getDate() - delta);
  return copy;
}

function addDays(date: Date, days: number) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function SwipeWeekPager({
  anchor = new Date(),
  events = SEED_EVENTS,
  onWeekChange,
  bounce = 26,
  corner = 18,
  sound = true,
  className,
}: SwipeWeekPagerProps) {
  const reduced = useReducedMotion();
  const stripRef = useRef<HTMLDivElement>(null);
  const [weekStart, setWeekStart] = useState(() => startOfWeek(anchor));
  const [selected, setSelected] = useState(() => {
    const today = new Date();
    const start = startOfWeek(anchor);
    const index = Math.floor((today.getTime() - start.getTime()) / 86_400_000);
    return index >= 0 && index < 7 ? index : 0;
  });
  const [direction, setDirection] = useState<1 | -1>(1);
  const [announcement, setAnnouncement] = useState("");

  const spring = reduced
    ? { duration: 0.08 }
    : { type: "spring" as const, stiffness: 420 + bounce * 1.4, damping: Math.max(18, 34 - bounce * 0.16) };

  const days = useMemo(() => Array.from({ length: 7 }, (_, index) => addDays(weekStart, index)), [weekStart]);
  const today = new Date();
  const monthLabel = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" }).format(weekStart);
  const rangeLabel = `${new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(weekStart)} – ${new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(addDays(weekStart, 6))}`;
  const dayEvents = events.filter((event) => event.day === selected);

  const moveWeek = (delta: number) => {
    const next = addDays(weekStart, delta * 7);
    setDirection(delta > 0 ? 1 : -1);
    setWeekStart(next);
    onWeekChange?.(next);
    setAnnouncement(`Week of ${new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric" }).format(next)}`);
    if (sound) playSound("swipe");
  };

  const goToday = () => {
    const next = startOfWeek(new Date());
    setDirection(next > weekStart ? 1 : -1);
    setWeekStart(next);
    const index = Math.floor((new Date().getTime() - next.getTime()) / 86_400_000);
    setSelected(index >= 0 && index < 7 ? index : 0);
    onWeekChange?.(next);
    setAnnouncement("This week");
    if (sound) playSound("refresh");
  };

  const onDragEnd = (_event: unknown, info: { offset: { x: number }; velocity: { x: number } }) => {
    const rtl = stripRef.current ? getComputedStyle(stripRef.current).direction === "rtl" : false;
    const towardNext = rtl ? info.offset.x > 0 : info.offset.x < 0;
    const strong = Math.abs(info.offset.x) > 44 || Math.abs(info.velocity.x) > 420;
    if (!strong) return;
    moveWeek(towardNext ? 1 : -1);
  };

  return (
    <div className={cn("w-full max-w-sm", className)}>
      <div style={{ borderRadius: corner }} className="overflow-hidden border bg-card text-card-foreground shadow-card">
        <div className="flex items-center justify-between gap-2 px-3 pt-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{monthLabel}</p>
            <p className="text-xs text-muted-foreground">{rangeLabel}</p>
          </div>
          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              onClick={goToday}
              className="flex h-8 items-center gap-1 rounded-full px-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <CalendarDays className="size-3.5" />
              Today
            </button>
            <button
              type="button"
              onClick={() => moveWeek(-1)}
              aria-label="Previous week"
              className="flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <ChevronLeft className="size-4 rtl:rotate-180" />
            </button>
            <button
              type="button"
              onClick={() => moveWeek(1)}
              aria-label="Next week"
              className="flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <ChevronRight className="size-4 rtl:rotate-180" />
            </button>
          </div>
        </div>

        <div
          ref={stripRef}
          tabIndex={0}
          aria-label="Week days. Swipe or use left and right arrow keys to change week."
          onKeyDown={(event) => {
            if (event.key === "ArrowLeft") {
              event.preventDefault();
              moveWeek(-1);
            } else if (event.key === "ArrowRight") {
              event.preventDefault();
              moveWeek(1);
            }
          }}
          className="px-2 pb-2 pt-3 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/40"
        >
          <AnimatePresence mode="wait" initial={false} custom={direction}>
            <motion.div
              key={weekStart.toISOString()}
              custom={direction}
              initial={{ opacity: 0, x: reduced ? 0 : direction * 32 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: reduced ? 0 : direction * -32 }}
              transition={spring}
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.18}
              dragSnapToOrigin
              onDragEnd={onDragEnd}
              className="flex touch-pan-y justify-between gap-0.5"
            >
              {days.map((date, index) => {
                const active = index === selected;
                const isToday = sameDay(date, today);
                const count = events.filter((event) => event.day === index).length;
                return (
                  <button
                    key={date.toISOString()}
                    type="button"
                    onClick={() => {
                      setSelected(index);
                      if (sound) playSound("tap");
                    }}
                    aria-pressed={active}
                    aria-label={`${new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" }).format(date)}${count ? `, ${count} events` : ""}`}
                    className={cn(
                      "flex min-w-0 flex-1 flex-col items-center gap-1 rounded-xl py-1.5 transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                      active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
                    )}
                  >
                    <span className={cn("text-[10px] font-medium uppercase", active ? "text-primary-foreground/75" : "text-muted-foreground")}>
                      {DAY_LABELS[index]}
                    </span>
                    <span className={cn("text-sm font-semibold tabular-nums", isToday && !active && "text-primary")}>{date.getDate()}</span>
                    <span className="flex h-1 items-center gap-0.5">
                      {Array.from({ length: Math.min(3, count) }, (_, dot) => (
                        <span key={dot} className={cn("size-1 rounded-full", active ? "bg-primary-foreground/80" : "bg-primary")} />
                      ))}
                    </span>
                  </button>
                );
              })}
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="border-t p-2.5">
          <div className="mb-1.5 flex items-center justify-between px-0.5">
            <p className="text-xs font-medium text-muted-foreground">
              {new Intl.DateTimeFormat("en-US", { weekday: "long", month: "short", day: "numeric" }).format(days[selected])}
            </p>
            <span className="text-[10px] font-medium text-muted-foreground">{dayEvents.length} event{dayEvents.length === 1 ? "" : "s"}</span>
          </div>
          <div className="flex flex-col gap-1.5">
            {dayEvents.length ? (
              dayEvents.map((event) => (
                <motion.div
                  key={event.id}
                  layout
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={spring}
                  className="flex items-center gap-2.5 rounded-xl border bg-background px-2.5 py-2"
                >
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-muted text-[10px] font-semibold text-muted-foreground tabular-nums">
                    {event.time}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-xs font-medium">{event.title}</span>
                  <Circle
                    className={cn(
                      "size-2 shrink-0",
                      event.tone === "success" ? "fill-success text-success" : event.tone === "warning" ? "fill-warning text-warning" : "fill-primary text-primary",
                    )}
                  />
                </motion.div>
              ))
            ) : (
              <p className="rounded-xl border border-dashed px-3 py-4 text-center text-xs text-muted-foreground">Nothing scheduled.</p>
            )}
          </div>
        </div>
      </div>

      <span className="sr-only" aria-live="polite">
        {announcement}
      </span>
    </div>
  );
}

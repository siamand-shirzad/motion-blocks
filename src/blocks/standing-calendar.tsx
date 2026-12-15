// Standing calendar: a tent-style desk calendar. Press next (or the page
// itself) and today's sheet flips up and over the binding rings to reveal the
// next day underneath; press back and the previous sheet swings down on top.
// The sheets turn in 3D around their top edge with a shadow that deepens as
// they lift. "Today" returns to the current date. Buttons are real <button>s
// and the date is announced politely. The arrows point along the inline
// direction, so they mirror in RTL.

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { cn } from "@/lib/cn";

export type StandingCalendarProps = {
  defaultDate?: Date;
  onChange?: (date: Date) => void;
  /** Length of a page turn, in ms. */
  duration?: number;
  /** 3D depth: smaller is more dramatic, in px. */
  perspective?: number;
  /** Corner radius of the sheets in px. */
  corner?: number;
  className?: string;
};

const EVENTS = ["Dentist at 9:30", "Ship v2.4 release notes", "Lunch with Sam", "Gym · legs", "Quarterly review", "Mum's birthday", "Water the plants", "Team offsite", "Pay rent"];

function Sheet({ date, corner }: { date: Date; corner: number }) {
  const month = date.toLocaleDateString("en-US", { month: "long" });
  const weekday = date.toLocaleDateString("en-US", { weekday: "long" });
  const event = EVENTS[(date.getDate() * 7 + date.getMonth()) % EVENTS.length];
  return (
    <div className="absolute inset-0 flex flex-col overflow-hidden border bg-card" style={{ borderRadius: corner }}>
      <div className="bg-primary pt-3 pb-1.5 text-center text-xs font-semibold uppercase tracking-[0.18em] text-primary-foreground">{month}</div>
      <div className="flex flex-1 flex-col items-center justify-center">
        <span dir="ltr" className="text-6xl font-semibold leading-none tracking-tight tabular-nums">{date.getDate()}</span>
        <span className="mt-1 text-xs font-medium text-muted-foreground">{weekday}</span>
      </div>
      <div className="mx-3 mb-3 truncate rounded-md bg-muted px-2 py-1 text-center text-[11px]">{event}</div>
    </div>
  );
}

export function StandingCalendar({ defaultDate, onChange, duration = 650, perspective = 700, corner = 12, className }: StandingCalendarProps) {
  const [date, setDate] = useState(() => {
    const d = defaultDate ?? new Date();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  });
  const [dir, setDir] = useState(1);
  const go = (days: number) => {
    const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
    setDir(days >= 0 ? 1 : -1);
    setDate(next);
    onChange?.(next);
  };
  const today = new Date();
  const isToday = date.toDateString() === today.toDateString();
  const ease = [0.45, 0, 0.2, 1] as const;
  const t = duration / 1000;
  const nav = "flex size-10 items-center justify-center rounded-full border bg-card shadow-card transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

  return (
    <div className={cn("flex flex-col items-center gap-2", className)}>
      <div className="flex items-center gap-3">
        <motion.button type="button" aria-label="Previous day" whileTap={{ scale: 0.88 }} onClick={() => go(-1)} className={nav}>
          <ChevronLeft className="size-4 rtl:-scale-x-100" />
        </motion.button>

        <div className="relative" style={{ width: 150, height: 168, perspective }}>
          {/* Back sheets peeking out give the pad some thickness. */}
          <div className="absolute inset-x-1 top-1.5 -bottom-1.5 border bg-muted" style={{ borderRadius: corner }} />
          <div className="absolute inset-x-0.5 top-1 -bottom-0.5 border bg-card" style={{ borderRadius: corner }} />

          <button
            type="button"
            tabIndex={-1}
            aria-label="Turn the page"
            onClick={() => go(1)}
            className="absolute inset-0 [transform-style:preserve-3d] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            style={{ borderRadius: corner }}
          >
            <AnimatePresence initial={false} custom={dir}>
              <motion.div
                key={date.toDateString()}
                custom={dir}
                className="absolute inset-0"
                style={{ originY: 0, backfaceVisibility: "hidden" }}
                variants={{
                  // Going back, the new sheet swings down over the top; going forward it waits underneath.
                  enter: (d: number) => (d < 0 ? { rotateX: 120, zIndex: 3 } : { rotateX: 0, zIndex: 1 }),
                  center: { rotateX: 0, zIndex: 2, transition: { duration: t, ease } },
                  // Going forward, the old sheet flips up and over the rings.
                  exit: (d: number) => (d > 0 ? { rotateX: 120, zIndex: 3, transition: { duration: t, ease } } : { zIndex: 1, transition: { duration: t } }),
                }}
                initial="enter"
                animate="center"
                exit="exit"
              >
                <Sheet date={date} corner={corner} />
              </motion.div>
            </AnimatePresence>
          </button>

          {/* Binding rings sit above every sheet. */}
          <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-2 z-10 flex justify-center gap-5">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className="h-4 w-1.5 rounded-full border border-foreground/30 bg-gradient-to-b from-muted to-muted-foreground/60" />
            ))}
          </div>
        </div>

        <motion.button type="button" aria-label="Next day" whileTap={{ scale: 0.88 }} onClick={() => go(1)} className={nav}>
          <ChevronRight className="size-4 rtl:-scale-x-100" />
        </motion.button>
      </div>

      <div className="flex h-10 items-center gap-2 text-xs text-muted-foreground" aria-live="polite">
        <span className="sr-only">{date.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</span>
        <AnimatePresence initial={false}>
          {!isToday && (
            <motion.button
              type="button"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              onClick={() => {
                setDir(date > today ? -1 : 1);
                const d = new Date(today.getFullYear(), today.getMonth(), today.getDate());
                setDate(d);
                onChange?.(d);
              }}
              className="h-10 rounded-full px-3 font-medium text-primary hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              Back to today
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

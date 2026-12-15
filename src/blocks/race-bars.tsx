// Race bars: several jobs running side by side, each bar surging ahead in
// uneven bursts the way real work does. As a job finishes, its bar turns green
// and a place badge pops in (1st, 2nd, 3rd…), and when every job is done the
// race holds for a moment and starts again (or stops, if `loop` is off). Each
// bar is a role="progressbar" with its job's name. Bars grow from the inline
// start, so they race right-to-left in RTL; numbers stay left-to-right.

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check } from "lucide-react";

import { cn } from "@/lib/cn";

export type RaceBarsProps = {
  tasks?: string[];
  /** Overall pace, 0.25–3. */
  speed?: number;
  /** How uneven the bursts are, 0 (steady) to 100 (jumpy). */
  jitter?: number;
  /** Start again after everyone finishes. */
  loop?: boolean;
  onFinish?: () => void;
  className?: string;
};

const DEFAULT_TASKS = ["Compile TypeScript", "Bundle client", "Optimise images", "Run unit tests"];
const PLACES = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th"];
const TICK_MS = 160;

type Lane = { value: number; pace: number; place: number };

const freshLanes = (n: number): Lane[] => Array.from({ length: n }, () => ({ value: 0, pace: 0.6 + Math.random() * 0.8, place: 0 }));

export function RaceBars({ tasks = DEFAULT_TASKS, speed = 1, jitter = 60, loop = true, onFinish, className }: RaceBarsProps) {
  const [lanes, setLanes] = useState(() => freshLanes(tasks.length));
  const [round, setRound] = useState(0);
  const finished = lanes.length > 0 && lanes.every((l) => l.value >= 100);

  // Start a new race when the task list changes size.
  useEffect(() => {
    setLanes(freshLanes(tasks.length));
  }, [tasks.length]);

  useEffect(() => {
    if (finished) {
      onFinish?.();
      if (!loop) return;
      const t = window.setTimeout(() => {
        setLanes(freshLanes(tasks.length));
        setRound((r) => r + 1);
      }, 1600);
      return () => window.clearTimeout(t);
    }
    const id = window.setInterval(() => {
      setLanes((prev) => {
        let placed = prev.reduce((m, l) => Math.max(m, l.place), 0);
        return prev.map((l) => {
          if (l.value >= 100) return l;
          // A burst, sometimes a stall: the jitter widens the spread.
          const j = jitter / 100;
          const burst = Math.random() < 0.15 * j ? 0 : 1 + (Math.random() - 0.5) * 2 * j;
          const value = Math.min(100, l.value + 2.2 * speed * l.pace * Math.max(0, burst) * (0.6 + Math.random() * 0.8));
          return { ...l, value, place: value >= 100 ? ++placed : 0 };
        });
      });
    }, TICK_MS);
    return () => window.clearInterval(id);
    // onFinish is a notification only; re-running the race when it changes identity would restart the timer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished, speed, jitter, loop, tasks.length]);

  return (
    <ul className={cn("flex w-full flex-col gap-3", className)}>
      {tasks.map((task, i) => {
        const lane = lanes[i] ?? { value: 0, pace: 1, place: 0 };
        const done = lane.value >= 100;
        return (
          <li key={task} className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2 text-xs">
              <span className={cn("flex-1 truncate text-start", done ? "text-foreground" : "text-muted-foreground")}>{task}</span>
              <AnimatePresence>
                {done && (
                  <motion.span
                    key={`${round}-${lane.place}`}
                    className={cn(
                      "flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-semibold",
                      lane.place === 1 ? "bg-success text-primary-foreground" : "bg-muted text-muted-foreground",
                    )}
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.6, opacity: 0 }}
                    transition={{ type: "spring", stiffness: 600, damping: 20 }}
                  >
                    <Check className="size-3" strokeWidth={3} />
                    {PLACES[lane.place - 1] ?? `${lane.place}th`}
                  </motion.span>
                )}
              </AnimatePresence>
              <span dir="ltr" className="w-9 text-end tabular-nums text-muted-foreground">
                {Math.floor(lane.value)}%
              </span>
            </div>
            <div
              role="progressbar"
              aria-label={task}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.floor(lane.value)}
              className="h-2 overflow-hidden rounded-full bg-muted"
            >
              <motion.div
                className={cn("h-full rounded-full transition-colors duration-300", done ? "bg-success" : "bg-primary")}
                initial={false}
                animate={{ width: `${lane.value}%` }}
                transition={lane.value === 0 ? { duration: 0.3 } : { type: "spring", stiffness: 180, damping: 22 }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

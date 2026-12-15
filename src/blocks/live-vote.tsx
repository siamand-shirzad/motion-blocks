// Live vote: a poll card where results arrive in real time. Press an option
// to vote: it pops, gets a check, and every bar springs to its share while
// the percentages count up. Other people's votes keep trickling in, so the
// bars keep shifting and a pulsing "Live" badge shows the poll is open. You
// can switch your vote or take it back. Options are real buttons with
// aria-pressed, and their labels carry the current share once results show.
// Bars grow from the inline start, so they fill right-to-left in RTL; the
// percentages stay left-to-right digits.

import { useEffect, useRef, useState } from "react";
import { motion, useSpring, useTransform } from "motion/react";
import { Check, Undo2 } from "lucide-react";

import { cn } from "@/lib/cn";

export type LiveVoteOption = { id: string; label: string; votes: number };

export type LiveVoteProps = {
  question?: string;
  options?: LiveVoteOption[];
  /** How busy the poll is: 0 (no one else voting) to 100. */
  activity?: number;
  /** Show results before you vote. */
  revealResults?: boolean;
  /** Spring liveliness of the bars, 0–100. */
  bounce?: number;
  onVote?: (id: string | null) => void;
  className?: string;
};

const DEFAULT_OPTIONS: LiveVoteOption[] = [
  { id: "lisbon", label: "Lisbon", votes: 142 },
  { id: "kyoto", label: "Kyoto", votes: 118 },
  { id: "reykjavik", label: "Reykjavík", votes: 64 },
];

function Percent({ value }: { value: number }) {
  const spring = useSpring(value, { stiffness: 140, damping: 22 });
  useEffect(() => spring.set(value), [value, spring]);
  const text = useTransform(spring, (v) => `${Math.round(v)}%`);
  return <motion.span dir="ltr" className="tabular-nums">{text}</motion.span>;
}

export function LiveVote({
  question = "Where should the team offsite be?",
  options = DEFAULT_OPTIONS,
  activity = 50,
  revealResults = false,
  bounce = 40,
  onVote,
  className,
}: LiveVoteProps) {
  const [counts, setCounts] = useState(() => Object.fromEntries(options.map((o) => [o.id, o.votes])) as Record<string, number>);
  const [mine, setMine] = useState<string | null>(null);

  // Other voters: a weighted random pick at a pace set by `activity`.
  const activityRef = useRef(activity);
  activityRef.current = activity;
  useEffect(() => {
    let timer = 0;
    const tick = () => {
      const a = activityRef.current;
      if (a > 0) {
        setCounts((c) => {
          const ids = Object.keys(c);
          const total = ids.reduce((s, id) => s + c[id] + 6, 0);
          let r = Math.random() * total;
          const pick = ids.find((id) => (r -= c[id] + 6) < 0) ?? ids[0];
          return { ...c, [pick]: c[pick] + 1 };
        });
      }
      timer = window.setTimeout(tick, a > 0 ? 2600 - a * 23 + Math.random() * 400 : 1000);
    };
    timer = window.setTimeout(tick, 900);
    return () => window.clearTimeout(timer);
  }, []);

  const vote = (id: string | null) => {
    setCounts((c) => {
      const next = { ...c };
      if (mine) next[mine] -= 1;
      if (id) next[id] += 1;
      return next;
    });
    setMine(id);
    onVote?.(id);
  };

  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const show = revealResults || mine !== null;
  const leader = Object.keys(counts).reduce((a, b) => (counts[b] > counts[a] ? b : a));
  const spring = { type: "spring" as const, stiffness: 200, damping: 26 - bounce * 0.16 };

  return (
    <div className={cn("w-80 max-w-full rounded-2xl border bg-card p-3.5 shadow-card", className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-semibold leading-snug">{question}</p>
        <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-destructive/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-destructive">
          <span className="relative flex size-1.5">
            <span className="absolute inset-0 rounded-full bg-destructive motion-safe:animate-ping" />
            <span className="relative size-1.5 rounded-full bg-destructive" />
          </span>
          Live
        </span>
      </div>

      <div className="mt-3 flex flex-col gap-1.5" role="group" aria-label={question}>
        {options.map((o) => {
          const share = total ? (counts[o.id] / total) * 100 : 0;
          const selected = mine === o.id;
          return (
            <motion.button
              key={o.id}
              type="button"
              aria-pressed={selected}
              aria-label={show ? `${o.label}, ${Math.round(share)}%` : o.label}
              onClick={() => vote(selected ? null : o.id)}
              whileTap={{ scale: 0.97 }}
              animate={selected ? { scale: [1, 1.03, 1], transition: { duration: 0.3 } } : { scale: 1 }}
              transition={{ type: "spring", stiffness: 500, damping: 22 }}
              className={cn(
                "relative isolate flex h-10 items-center gap-2 overflow-hidden rounded-xl border px-3 text-sm font-medium outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50",
                selected ? "border-primary/50" : "hover:bg-muted/60",
              )}
            >
              <motion.span
                aria-hidden
                className={cn("absolute inset-y-0 start-0 -z-10", selected ? "bg-primary/20" : o.id === leader ? "bg-chart-2/20" : "bg-muted")}
                initial={false}
                animate={{ width: show ? `${share}%` : "0%" }}
                transition={spring}
              />
              <span className="min-w-0 flex-1 truncate text-start">{o.label}</span>
              {selected && (
                <motion.span initial={{ scale: 0, rotate: -45 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 600, damping: 20 }}>
                  <Check className="size-4 text-primary" aria-hidden />
                </motion.span>
              )}
              {show && (
                <motion.span initial={{ opacity: 0, x: 6 }} animate={{ opacity: 1, x: 0 }} className="text-xs text-muted-foreground">
                  <Percent value={share} />
                </motion.span>
              )}
            </motion.button>
          );
        })}
      </div>

      <div className="mt-2 flex h-10 items-center justify-between text-xs text-muted-foreground">
        <span>
          <span dir="ltr" className="tabular-nums">{total.toLocaleString("en-US")}</span> votes
        </span>
        {mine && (
          <button
            type="button"
            onClick={() => vote(null)}
            className="-me-2 flex h-10 items-center gap-1 rounded-lg px-2 outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <Undo2 className="size-3.5" aria-hidden /> Undo vote
          </button>
        )}
      </div>
    </div>
  );
}

// Chat poll: a poll message as it appears in a group chat. Before you vote the
// options are plain tappable rows; the moment you vote, every row fills with a
// bar showing its share, percentages count up, your choice gets a check and the
// winner is marked. Tap your choice again to retract it. Single-choice polls
// move your vote; multiple-choice polls toggle each option. A footer shows the
// total votes, and voter avatars sit on each option. Poll can be closed.
//
// Accessibility: options are role="radio" (single) or "checkbox" (multiple)
// inside a labelled group; results are real text, and a live region announces
// "Vote recorded".

import { useEffect, useRef, useState } from "react";
import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { Check, Lock } from "lucide-react";

import { cn } from "@/lib/cn";

export type PollOption = { id: string; label: string; /** Votes from everyone except you. */ votes: number; voters?: string[] };

export type ChatPollProps = {
  question?: string;
  options?: PollOption[];
  /** Allow picking several options. */
  multiple?: boolean;
  /** Show the poll as closed: results only. */
  closed?: boolean;
  /** Author line above the poll. */
  author?: string;
  /** Start with these option ids already chosen. */
  defaultChoice?: string[];
  onVote?: (choice: string[]) => void;
  className?: string;
};

function Percent({ value }: { value: number }) {
  const mv = useMotionValue(0);
  const text = useTransform(mv, (v) => `${Math.round(v)}%`);
  useEffect(() => {
    const c = animate(mv, value, { duration: 0.6, ease: [0.22, 1, 0.36, 1] });
    return () => c.stop();
  }, [value, mv]);
  return <motion.span>{text}</motion.span>;
}

export function ChatPoll({ question = "", options = [], multiple = false, closed = false, author, defaultChoice = [], onVote, className }: ChatPollProps) {
  const [choice, setChoice] = useState<string[]>(defaultChoice);
  const [note, setNote] = useState("");
  const noteTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(noteTimer.current), []);

  const voted = choice.length > 0 || closed;
  const counts = options.map((o) => o.votes + (choice.includes(o.id) ? 1 : 0));
  const total = counts.reduce((a, b) => a + b, 0);
  const max = Math.max(...counts);
  const people = options.reduce((a, o) => a + o.votes, 0) + (choice.length ? 1 : 0);

  const pick = (id: string) => {
    if (closed) return;
    const next = multiple ? (choice.includes(id) ? choice.filter((x) => x !== id) : [...choice, id]) : choice.includes(id) ? [] : [id];
    setChoice(next);
    onVote?.(next);
    setNote(next.length ? "Vote recorded" : "Vote removed");
    window.clearTimeout(noteTimer.current);
    noteTimer.current = window.setTimeout(() => setNote(""), 1500);
  };

  return (
    <div className={cn("w-full max-w-xs rounded-2xl rounded-es-md border bg-card p-3 shadow-card", className)}>
      {author && <p className="mb-0.5 text-[11px] font-medium text-primary">{author}</p>}
      <p id="poll-q" className="text-[15px] font-semibold leading-snug">{question}</p>
      <p className="mb-2.5 mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
        {closed && <Lock className="size-3" aria-hidden />}
        {closed ? "Final results" : multiple ? "Select one or more" : "Select one"}
      </p>

      <div role={multiple ? "group" : "radiogroup"} aria-labelledby="poll-q" className="space-y-1.5">
        {options.map((o, i) => {
          const mine = choice.includes(o.id);
          const pct = total ? (counts[i] / total) * 100 : 0;
          const win = voted && counts[i] === max && max > 0;
          return (
            <button
              key={o.id}
              type="button"
              role={multiple ? "checkbox" : "radio"}
              aria-checked={mine}
              disabled={closed}
              onClick={() => pick(o.id)}
              className={cn(
                "relative flex min-h-11 w-full items-center gap-2.5 overflow-hidden rounded-xl border px-3 py-2 text-start text-sm transition-[border-color,transform] duration-150 active:scale-[0.985] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:active:scale-100",
                mine ? "border-primary" : "hover:border-muted-foreground/40",
              )}
            >
              <motion.span
                aria-hidden
                className={cn("absolute inset-y-0 start-0 w-full origin-left rounded-r-none rtl:origin-right", mine ? "bg-primary/20" : win ? "bg-primary/12" : "bg-muted")}
                initial={false}
                animate={{ scaleX: voted ? pct / 100 : 0 }}
                transition={{ type: "spring", stiffness: 110, damping: 20 }}
              />
              <span
                className={cn("relative flex size-5 shrink-0 items-center justify-center border-[1.5px] transition-colors", multiple ? "rounded-md" : "rounded-full", mine ? "border-primary bg-primary text-primary-foreground" : "border-input")}
              >
                {mine && (
                  <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 600, damping: 24 }}>
                    <Check className="size-3" strokeWidth={3} />
                  </motion.span>
                )}
              </span>
              <span className={cn("relative min-w-0 flex-1 truncate", win && "font-semibold")}>{o.label}</span>
              {voted && (
                <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="relative flex items-center gap-1.5">
                  <span className="flex -space-x-1.5 rtl:space-x-reverse">
                    {(o.voters ?? []).slice(0, 3).map((v) => (
                      <span key={v} className="flex size-4 items-center justify-center rounded-full bg-card text-[7px] font-bold ring-1 ring-border">{v}</span>
                    ))}
                  </span>
                  <span className="w-9 text-end text-xs font-semibold tabular-nums"><Percent value={pct} /></span>
                </motion.span>
              )}
            </button>
          );
        })}
      </div>

      <p className="mt-2.5 text-[11px] text-muted-foreground tabular-nums">
        {people} {people === 1 ? "person" : "people"} voted
        {!closed && !voted && " · results show after you vote"}
      </p>
      <p className="sr-only" role="status" aria-live="polite">{note}</p>
    </div>
  );
}

// Feedback bar: the "Was this helpful?" strip at the end of a docs page.
// Press a thumb and it pops, then the bar grows into a short comment box
// tuned to your answer ("What was missing?" for a no). Send or skip, and the
// bar folds down into a thank-you. Height and width morph with a layout
// spring. The thumbs are a pair of toggle buttons, the box has a real label,
// focus moves into it when it opens, and the thank-you is announced.

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, ThumbsDown, ThumbsUp } from "lucide-react";

import { cn } from "@/lib/cn";

type Vote = "up" | "down";
type Phase = "ask" | "comment" | "thanks";

export type FeedbackBarProps = {
  question?: string;
  onSubmit?: (feedback: { vote: Vote; comment: string }) => void;
  /** Ask for a comment after the vote; off goes straight to the thank-you. */
  askComment?: boolean;
  /** Corner radius in px. */
  corner?: number;
  /** How lively the morphs are, 0 (none) to 100. */
  bounce?: number;
  className?: string;
};

export function FeedbackBar({ question = "Was this page helpful?", onSubmit, askComment = true, corner = 16, bounce = 25, className }: FeedbackBarProps) {
  const [phase, setPhase] = useState<Phase>("ask");
  const [vote, setVote] = useState<Vote | null>(null);
  const [comment, setComment] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  const id = useId();

  useEffect(() => {
    if (phase === "comment") box.current?.focus({ preventScroll: true });
  }, [phase]);

  const choose = (v: Vote) => {
    setVote(v);
    if (askComment) setPhase("comment");
    else finish(v, "");
  };
  const finish = (v: Vote, text: string) => {
    setPhase("thanks");
    onSubmit?.({ vote: v, comment: text.trim() });
  };
  const reset = () => {
    setPhase("ask");
    setVote(null);
    setComment("");
  };

  const spring = { type: "spring" as const, stiffness: 360, damping: 32 - bounce * 0.2 };
  const fade = { initial: { opacity: 0, filter: "blur(3px)" }, animate: { opacity: 1, filter: "blur(0px)" }, exit: { opacity: 0, filter: "blur(3px)", transition: { duration: 0.12 } } };
  const thumb = (v: Vote) =>
    cn(
      "flex size-10 items-center justify-center rounded-full border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
      vote === v && (v === "up" ? "border-success text-success" : "border-destructive text-destructive"),
    );

  return (
    <motion.section
      layout
      aria-label="Page feedback"
      transition={spring}
      style={{ borderRadius: corner }}
      className={cn("w-fit max-w-full overflow-hidden border bg-card p-2 shadow-card", phase === "comment" && "w-80", className)}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        {phase === "ask" && (
          <motion.div key="ask" layout="position" {...fade} transition={spring} className="flex items-center gap-3 ps-2">
            <p className="whitespace-nowrap text-sm font-medium">{question}</p>
            <div className="flex gap-1.5" role="group" aria-label="Rate this page">
              {(["up", "down"] as const).map((v) => (
                <motion.button
                  key={v}
                  type="button"
                  aria-label={v === "up" ? "Yes, helpful" : "No, not helpful"}
                  aria-pressed={vote === v}
                  onClick={() => choose(v)}
                  whileTap={{ scale: 0.85, rotate: v === "up" ? -12 : 12 }}
                  className={thumb(v)}
                >
                  {v === "up" ? <ThumbsUp className="size-4" /> : <ThumbsDown className="size-4" />}
                </motion.button>
              ))}
            </div>
          </motion.div>
        )}

        {phase === "comment" && vote && (
          <motion.form
            key="comment"
            layout="position"
            {...fade}
            transition={spring}
            className="flex flex-col gap-2 p-1"
            onSubmit={(e) => {
              e.preventDefault();
              finish(vote, comment);
            }}
          >
            <label htmlFor={id} className="flex items-center gap-2 text-sm font-medium">
              <motion.span
                initial={{ scale: 0.4, rotate: vote === "up" ? -30 : 30 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: "spring", stiffness: 500, damping: 12 }}
                className={cn("flex size-6 items-center justify-center rounded-full", vote === "up" ? "bg-success/15 text-success" : "bg-destructive/15 text-destructive")}
                aria-hidden
              >
                {vote === "up" ? <ThumbsUp className="size-3.5" /> : <ThumbsDown className="size-3.5" />}
              </motion.span>
              {vote === "up" ? "What did you find useful?" : "What was missing or wrong?"}
            </label>
            <textarea
              ref={box}
              id={id}
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={vote === "up" ? "The code samples were spot on…" : "I couldn't find how to…"}
              className="resize-none rounded-lg border bg-background px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => finish(vote, "")}
                className="h-10 rounded-lg px-3 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                Skip
              </button>
              <motion.button
                type="submit"
                whileTap={{ scale: 0.96 }}
                className="h-10 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                Send
              </motion.button>
            </div>
          </motion.form>
        )}

        {phase === "thanks" && (
          <motion.div key="thanks" layout="position" {...fade} transition={spring} className="flex items-center gap-2 px-2 py-2">
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 600, damping: 14, delay: 0.05 }}
              className="flex size-6 items-center justify-center rounded-full bg-success text-primary-foreground"
              aria-hidden
            >
              <Check className="size-3.5" strokeWidth={3} />
            </motion.span>
            <p className="whitespace-nowrap text-sm font-medium" role="status">
              Thanks for the feedback!
            </p>
            <button
              type="button"
              onClick={reset}
              className="ms-1 h-10 rounded-lg px-2 text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              Undo
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  );
}

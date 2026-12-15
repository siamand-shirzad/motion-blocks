// Listen: a "Listen to this article" pill. Press it and it unfolds into a
// small player (pause, progress ring, time left, speed) while the text below
// lights up word by word, or sentence by sentence, as it is "read". Press a
// word to jump there (a pointer shortcut; the pill covers the keyboard). The
// pill resizes on a spring as one object. The read position is simulated at
// `wpm` words a minute (wire it to speechSynthesis boundary events for real
// speech). Controls are real <button>s; the highlight is visual only, so
// screen readers read the text normally.

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AudioLines, Pause, Play, X } from "lucide-react";

import { cn } from "@/lib/cn";

export type ListenProps = {
  text?: string;
  /** Reading speed in words per minute. */
  wpm?: number;
  /** Highlight one word or the whole sentence being read. */
  highlight?: "word" | "sentence";
  /** How lively the pill unfolds, 0 (none) to 100. */
  bounce?: number;
  className?: string;
};

const DEFAULT_TEXT =
  "The night train to Lisbon leaves at ten. Most passengers sleep through the border, but the best part is dawn, when the track bends along the river and the whole carriage turns gold.";

const SPEEDS = [1, 1.25, 1.5, 2];

export function Listen({ text = DEFAULT_TEXT, wpm = 180, highlight = "word", bounce = 35, className }: ListenProps) {
  const words = useMemo(() => text.split(/\s+/).filter(Boolean), [text]);
  // Which sentence each word belongs to.
  const sentenceOf = useMemo(() => {
    let n = 0;
    return words.map((w) => {
      const s = n;
      if (/[.!?]$/.test(w)) n += 1;
      return s;
    });
  }, [words]);

  const [open, setOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0); // fractional word index
  const [speed, setSpeed] = useState(0);
  const rate = SPEEDS[speed];

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      setPos((p) => p + ((now - last) / 60000) * wpm * rate);
      last = now;
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing, wpm, rate]);
  useEffect(() => {
    if (pos >= words.length) {
      setPlaying(false);
      setPos(0);
      setOpen(false);
    }
  }, [pos, words.length]);

  const current = Math.floor(pos);
  const left = Math.max(0, Math.ceil(((words.length - pos) / (wpm * rate)) * 60));
  const progress = pos / words.length;
  const spring = { type: "spring" as const, stiffness: 380, damping: 30 - bounce * 0.2 };
  const icon = "flex size-10 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

  return (
    <div className={cn("flex w-80 flex-col items-start gap-3", className)}>
      <motion.div layout transition={spring} className="relative flex h-11 items-center overflow-hidden rounded-full border bg-card shadow-card" style={{ borderRadius: 999 }}>
        <AnimatePresence mode="popLayout" initial={false}>
          {!open ? (
            <motion.button
              key="closed"
              layout="position"
              type="button"
              onClick={() => {
                setOpen(true);
                setPlaying(true);
              }}
              initial={{ opacity: 0, filter: "blur(4px)" }}
              animate={{ opacity: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, filter: "blur(4px)" }}
              className="flex h-11 items-center gap-2 rounded-full ps-3.5 pe-4 text-sm font-medium focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring/50"
            >
              <AudioLines className="size-4 text-primary" />
              Listen · {Math.max(1, Math.round(words.length / wpm))} min
            </motion.button>
          ) : (
            <motion.div key="open" layout="position" className="flex items-center gap-0.5 px-0.5" initial={{ opacity: 0, filter: "blur(4px)" }} animate={{ opacity: 1, filter: "blur(0px)" }} exit={{ opacity: 0, filter: "blur(4px)" }}>
              <button type="button" aria-label={playing ? "Pause" : "Resume"} onClick={() => setPlaying(!playing)} className={cn(icon, "relative")}>
                {/* Progress ring around the play button. */}
                <svg aria-hidden viewBox="0 0 36 36" className="absolute inset-0 -rotate-90">
                  <circle cx="18" cy="18" r="16" fill="none" stroke="var(--muted)" strokeWidth="2.5" />
                  <circle cx="18" cy="18" r="16" fill="none" stroke="var(--primary)" strokeWidth="2.5" strokeLinecap="round" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - progress} />
                </svg>
                {playing ? <Pause className="size-3.5 fill-current" /> : <Play className="size-3.5 translate-x-px fill-current" />}
              </button>
              <span dir="ltr" className="w-11 text-center text-xs tabular-nums text-muted-foreground">
                -{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
              </span>
              <button type="button" aria-label={`Speed ${rate}×`} onClick={() => setSpeed((s) => (s + 1) % SPEEDS.length)} className="h-10 w-12 rounded-full text-xs font-semibold tabular-nums hover:bg-muted focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                {rate}×
              </button>
              <button
                type="button"
                aria-label="Stop listening"
                onClick={() => {
                  setPlaying(false);
                  setOpen(false);
                  setPos(0);
                }}
                className={icon}
              >
                <X className="size-4" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      <p className="text-start text-[13px] leading-relaxed">
        {words.map((w, i) => {
          const lit = open && (highlight === "word" ? i === current : sentenceOf[i] === sentenceOf[current]);
          const read = open && i < current;
          return (
            <span key={i}>
              <button
                type="button"
                tabIndex={-1}
                onClick={() => {
                  if (!open) setOpen(true);
                  setPos(i);
                  setPlaying(true);
                }}
                className={cn(
                  "inline cursor-pointer rounded-[4px] px-[1px] text-start transition-colors duration-200",
                  lit ? "bg-primary/15 text-foreground" : read ? "text-foreground" : open ? "text-muted-foreground" : "text-foreground",
                )}
              >
                {w}
              </button>{" "}
            </span>
          );
        })}
      </p>
    </div>
  );
}

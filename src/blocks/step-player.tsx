// Step player: a how-to that plays itself one step at a time, like stories.
// A segmented bar fills across the top while each step is on screen, then the
// next one slides in. Press play/pause, skip either way, or press a segment
// to jump. Steps slide toward the inline end, so they mirror in RTL. Each
// segment is a real <button>, the step text sits in a polite live region, and
// with reduced motion the slide becomes a fade.

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from "lucide-react";

import { cn } from "@/lib/cn";

export type Step = { title: string; detail: string };

export type StepPlayerProps = {
  title?: string;
  steps?: Step[];
  /** Seconds each step stays on screen. */
  stepDuration?: number;
  /** Show the step number badge. */
  showNumbers?: boolean;
  /** How lively the steps slide, 0 (none) to 100. */
  bounce?: number;
  className?: string;
};

const DEFAULT_STEPS: Step[] = [
  { title: "Rinse the filter", detail: "Wet the paper filter with hot water and pour that water away." },
  { title: "Add the grounds", detail: "20 g of medium-fine coffee. Shake the cone to level the bed." },
  { title: "Let it bloom", detail: "Pour 40 g of water and wait 30 seconds while it bubbles." },
  { title: "Pour in circles", detail: "Slowly pour up to 320 g, keeping the bed just covered." },
  { title: "Drain and serve", detail: "It should finish around 3:00. Swirl and enjoy." },
];

export function StepPlayer({ title = "Pour-over coffee", steps = DEFAULT_STEPS, stepDuration = 4, showNumbers = true, bounce = 30, className }: StepPlayerProps) {
  const [index, setIndex] = useState(0);
  const [dir, setDir] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0); // ms into the current step
  const done = index === steps.length - 1 && elapsed >= stepDuration * 1000;

  const root = useRef<HTMLDivElement>(null);
  const [rtl, setRtl] = useState(false);
  useLayoutEffect(() => {
    if (root.current) setRtl(getComputedStyle(root.current).direction === "rtl");
  }, []);

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      setElapsed((e) => e + (now - last));
      last = now;
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing]);
  useEffect(() => {
    if (elapsed < stepDuration * 1000) return;
    if (index < steps.length - 1) {
      setDir(1);
      setIndex(index + 1);
      setElapsed(0);
    } else setPlaying(false);
  }, [elapsed, index, stepDuration, steps.length]);

  const jump = (i: number) => {
    const next = Math.max(0, Math.min(steps.length - 1, i));
    setDir(next >= index ? 1 : -1);
    setIndex(next);
    setElapsed(0);
  };
  const play = () => {
    if (done) {
      jump(0);
      setPlaying(true);
    } else setPlaying(!playing);
  };

  const step = steps[index];
  const shift = (rtl ? -1 : 1) * 36;
  const spring = { type: "spring" as const, stiffness: 320, damping: 30 - bounce * 0.18 };
  const round = "flex size-10 items-center justify-center rounded-full transition-colors hover:bg-muted disabled:opacity-35 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

  return (
    <div ref={root} className={cn("flex w-72 flex-col gap-3 rounded-2xl border bg-card p-4 shadow-card", className)}>
      <div className="flex gap-1" role="group" aria-label="Steps">
        {steps.map((s, i) => (
          <button
            key={s.title}
            type="button"
            aria-label={`Step ${i + 1}: ${s.title}`}
            aria-current={i === index ? "step" : undefined}
            onClick={() => jump(i)}
            className="group relative flex h-4 flex-1 items-center rounded-full focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <span aria-hidden className="absolute inset-x-0 -inset-y-3" />
            <span className="relative h-1 w-full overflow-hidden rounded-full bg-muted transition-[height] group-hover:h-1.5">
              <span
                className="absolute inset-y-0 start-0 rounded-full bg-primary"
                style={{ width: i < index ? "100%" : i > index ? "0%" : `${Math.min(100, (elapsed / (stepDuration * 1000)) * 100)}%` }}
              />
            </span>
          </button>
        ))}
      </div>

      <div className="text-xs font-medium text-muted-foreground">{title}</div>

      <div aria-live="polite" className="relative h-[4.5rem] overflow-hidden">
        <AnimatePresence initial={false} custom={dir} mode="popLayout">
          <motion.div
            key={index}
            custom={dir}
            className="flex gap-3"
            variants={{
              enter: (d: number) => ({ x: d * shift, opacity: 0 }),
              center: { x: 0, opacity: 1 },
              exit: (d: number) => ({ x: -d * shift, opacity: 0 }),
            }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={spring}
          >
            {showNumbers && (
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold tabular-nums text-accent-foreground">{index + 1}</span>
            )}
            <div className="min-w-0 text-start">
              <div className="text-sm font-semibold">{step.title}</div>
              <p className="text-[13px] leading-snug text-muted-foreground">{step.detail}</p>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="flex items-center justify-between">
        <span className="text-xs tabular-nums text-muted-foreground">
          {index + 1} of {steps.length}
        </span>
        <div className="flex items-center gap-1">
          <motion.button type="button" aria-label="Previous step" whileTap={{ scale: 0.85 }} disabled={index === 0} onClick={() => jump(index - 1)} className={round}>
            <ChevronLeft className="size-5 rtl:-scale-x-100" />
          </motion.button>
          <motion.button
            type="button"
            aria-label={done ? "Replay" : playing ? "Pause" : "Play"}
            whileTap={{ scale: 0.88 }}
            onClick={play}
            className="flex size-10 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-card focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span key={done ? "r" : playing ? "p" : "s"} initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.3, opacity: 0 }} transition={{ type: "spring", stiffness: 500, damping: 28 }}>
                {done ? <RotateCcw className="size-4" /> : playing ? <Pause className="size-4 fill-current" /> : <Play className="size-4 translate-x-px fill-current" />}
              </motion.span>
            </AnimatePresence>
          </motion.button>
          <motion.button type="button" aria-label="Next step" whileTap={{ scale: 0.85 }} disabled={index === steps.length - 1} onClick={() => jump(index + 1)} className={round}>
            <ChevronRight className="size-5 rtl:-scale-x-100" />
          </motion.button>
        </div>
      </div>
    </div>
  );
}

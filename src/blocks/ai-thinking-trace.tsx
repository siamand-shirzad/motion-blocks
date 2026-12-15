// AI thinking trace: a collapsible log of what an agent did before answering.
// The header ("Thought for 14s") opens the list with a height spring; every
// step carries a kind icon (reasoning, search, code), a status mark (spinner,
// check, queued) and a duration chip, and steps with detail open on their own.
// "Replay" re-runs the trace so you can watch steps go queued -> running -> done.
//
// Accessibility: header and step rows are real buttons with aria-expanded and
// aria-controls; the whole trace is a labelled region. Spinners and shimmer
// stop under prefers-reduced-motion (the state is still shown by icon and text).

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Brain, Check, ChevronDown, CodeXml, LoaderCircle, RotateCcw, Search } from "lucide-react";

import { cn } from "@/lib/cn";
import { playSound } from "@/lib/sound";

export type TraceStep = {
  id: string;
  kind: "reasoning" | "search" | "code";
  title: string;
  detail?: string;
  /** Duration in seconds, shown as a chip once the step is done. */
  seconds: number;
};

export type AiThinkingTraceProps = {
  steps?: TraceStep[];
  defaultOpen?: boolean;
  /** Real milliseconds a step takes to "run" on Replay is its seconds times this. */
  replaySpeed?: number;
  sound?: boolean;
  className?: string;
};

const DEFAULT_STEPS: TraceStep[] = [
  { id: "1", kind: "reasoning", title: "Understand the question", detail: "The user wants to know why checkout latency doubled after Tuesday's deploy, not just which service is slow.", seconds: 2 },
  { id: "2", kind: "search", title: "Search release notes and traces", detail: "Found 3 matching traces and release 4.18.2, which switched the payments client to a new retry policy.", seconds: 5 },
  { id: "3", kind: "code", title: "Read retry configuration", detail: "payments/client.ts: maxRetries 2 -> 5, backoff removed. Timeouts now stack on every slow request.", seconds: 4 },
  { id: "4", kind: "reasoning", title: "Draft the explanation", detail: "Lead with the cause, then the evidence, then a two-line fix and how to verify it.", seconds: 3 },
];

const KIND = { reasoning: Brain, search: Search, code: CodeXml } as const;
const spring = { type: "spring", stiffness: 420, damping: 38, mass: 0.9 } as const;

function Collapse({ open, id, children }: { open: boolean; id: string; children: React.ReactNode }) {
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          id={id}
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ height: spring, opacity: { duration: 0.18 } }}
          className="overflow-hidden"
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function AiThinkingTrace({ steps = DEFAULT_STEPS, defaultOpen = true, replaySpeed = 1, sound = true, className }: AiThinkingTraceProps) {
  const reduce = useReducedMotion();
  const uid = useId();
  const [open, setOpen] = useState(defaultOpen);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  // Number of steps finished; the next one is running. steps.length = all done.
  const [done, setDone] = useState(steps.length);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const total = steps.reduce((n, s) => n + s.seconds, 0);
  const running = done < steps.length;

  const advance = (from: number) => {
    if (from >= steps.length) {
      if (sound) playSound("success");
      return;
    }
    timer.current = window.setTimeout(() => {
      setDone(from + 1);
      advance(from + 1);
    }, Math.max(350, steps[from].seconds * 260 * replaySpeed));
  };
  const replay = () => {
    window.clearTimeout(timer.current);
    if (sound) playSound("refresh");
    setOpen(true);
    setDone(0);
    advance(0);
  };

  const toggle = () => {
    if (sound) playSound(open ? "close" : "open");
    setOpen((o) => !o);
  };
  const toggleStep = (id: string) => {
    if (sound) playSound("tap");
    setExpanded((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  };

  return (
    <section aria-label="Agent trace" className={cn("w-80 max-w-full rounded-2xl border bg-card shadow-card", className)}>
      <div className="flex items-center gap-1 pe-2">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={`${uid}-list`}
          onClick={toggle}
          className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-2xl px-4 text-start text-sm font-medium focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          {running ? (
            <motion.span
              className="bg-clip-text text-transparent"
              style={{ backgroundImage: "linear-gradient(100deg, var(--muted-foreground) 35%, var(--foreground) 50%, var(--muted-foreground) 65%)", backgroundSize: "250% 100%" }}
              animate={reduce ? undefined : { backgroundPositionX: ["100%", "-100%"] }}
              transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
            >
              Thinking…
            </motion.span>
          ) : (
            <span>Thought for {total}s</span>
          )}
          <motion.span animate={{ rotate: open ? 180 : 0 }} transition={spring} className="ms-auto text-muted-foreground">
            <ChevronDown className="size-4" />
          </motion.span>
        </button>
        <button
          type="button"
          aria-label="Replay trace"
          onClick={replay}
          className="flex size-10 items-center justify-center rounded-full text-muted-foreground transition-[background-color,transform] hover:bg-muted hover:text-foreground active:scale-90 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <RotateCcw className="size-4" />
        </button>
      </div>

      <Collapse open={open} id={`${uid}-list`}>
        <ol className="relative px-3 pb-3">
          {steps.map((s, i) => {
            const state = i < done ? "done" : i === done ? "running" : "queued";
            const Icon = KIND[s.kind];
            const isOpen = expanded.has(s.id) && state !== "queued";
            const last = i === steps.length - 1;
            return (
              <li key={s.id} className="relative">
                {!last && <span aria-hidden className="absolute start-[1.2rem] top-9 bottom-0 w-px bg-border" />}
                <button
                  type="button"
                  disabled={!s.detail || state === "queued"}
                  aria-expanded={s.detail ? isOpen : undefined}
                  aria-controls={`${uid}-d${s.id}`}
                  onClick={() => toggleStep(s.id)}
                  className={cn(
                    "relative flex min-h-10 w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-start transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                    s.detail && state !== "queued" && "hover:bg-muted/60",
                    state === "queued" && "opacity-50",
                  )}
                >
                  <span className={cn("relative flex size-7 shrink-0 items-center justify-center rounded-full border bg-background", state === "running" && "border-primary/50 text-primary", state === "done" && "text-muted-foreground")}>
                    <Icon className="size-3.5" />
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm">{s.title}</span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    {state === "done" && (
                      <motion.span initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={spring} className="flex items-center gap-1.5">
                        <span className="rounded-full bg-muted px-1.5 py-0.5 text-[11px] tabular-nums text-muted-foreground">{s.seconds}s</span>
                        <Check className="size-3.5 text-success" aria-label="Done" />
                      </motion.span>
                    )}
                    {state === "running" && <LoaderCircle aria-label="Running" className="size-3.5 text-primary motion-safe:animate-spin" />}
                    {state === "queued" && <span className="text-[11px] text-muted-foreground">Queued</span>}
                  </span>
                </button>
                <Collapse open={isOpen} id={`${uid}-d${s.id}`}>
                  <p className="ms-[2.4rem] me-2 pb-2 pt-0.5 text-xs leading-relaxed text-muted-foreground">{s.detail}</p>
                </Collapse>
              </li>
            );
          })}
        </ol>
      </Collapse>
    </section>
  );
}

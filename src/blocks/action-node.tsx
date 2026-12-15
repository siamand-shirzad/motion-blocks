// Action node: the step cards of a workflow builder, chained top to bottom.
// Hovering (or focusing into) a node lifts it, pops its input and output
// ports, and reveals a Test button; testing a node spins briefly and lands a
// check. Hovering the gap between two nodes sends a pulse down the edge and
// shows a + button that inserts a new step, which springs into place while the
// cards below slide down; added steps can be removed. Every control is a real
// button with a label, and the hidden ones appear on keyboard focus too.
// Cards use logical spacing, so icons and text mirror in RTL.

import { useEffect, useRef, useState, type ComponentType } from "react";
import { AnimatePresence, motion, useReducedMotion, type Transition } from "motion/react";
import { Bell, Check, LoaderCircle, Mail, Play, Plus, Split, X, Zap } from "lucide-react";

import { cn } from "@/lib/cn";

export type ActionKind = "trigger" | "condition" | "action";
export type ActionStep = { id: string; kind: ActionKind; title: string; detail: string; icon?: ComponentType<{ className?: string }>; added?: boolean };

export type ActionNodeProps = {
  steps?: ActionStep[];
  /** Card corner radius in px. */
  corner?: number;
  /** How far a hovered card rises, in px. */
  lift?: number;
  /** How lively cards move, 0–100. */
  bounce?: number;
  /** Send a pulse down the edges on hover. */
  pulse?: boolean;
  className?: string;
};

const DEFAULT_STEPS: ActionStep[] = [
  { id: "t", kind: "trigger", title: "New order placed", detail: "Shop · any channel", icon: Zap },
  { id: "c", kind: "condition", title: "Order total over $500", detail: "Otherwise skip to end", icon: Split },
  { id: "a", kind: "action", title: "Email the customer", detail: "Template: VIP thank-you", icon: Mail },
];

const KIND = {
  trigger: { label: "Trigger", tint: "var(--chart-3)" },
  condition: { label: "Condition", tint: "var(--chart-4)" },
  action: { label: "Action", tint: "var(--primary)" },
} as const;

function StepCard({ step, corner, lift, spring, onRemove }: { step: ActionStep; corner: number; lift: number; spring: Transition; onRemove: () => void }) {
  const [hot, setHot] = useState(false);
  const [test, setTest] = useState<"idle" | "running" | "done">("idle");
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const run = () => {
    if (test === "running") return;
    setTest("running");
    timer.current = window.setTimeout(() => {
      setTest("done");
      timer.current = window.setTimeout(() => setTest("idle"), 1600);
    }, 900);
  };
  const Icon = step.icon ?? Bell;
  const k = KIND[step.kind];

  return (
    <motion.div
      role="group"
      aria-label={`${k.label}: ${step.title}`}
      className={cn("relative w-full border bg-card px-3 py-2 text-start transition-shadow duration-200", hot ? "shadow-raised" : "shadow-card")}
      style={{ borderRadius: corner }}
      onPointerEnter={() => setHot(true)}
      onPointerLeave={() => setHot(false)}
      onFocus={() => setHot(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setHot(false)}
      animate={{ y: hot ? -lift : 0 }}
      transition={spring}
    >
      {/* Ports. */}
      {step.kind !== "trigger" && <Port hot={hot} side="top" />}
      <Port hot={hot} side="bottom" />

      <div className="flex items-center gap-2.5">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg" style={{ background: `color-mix(in oklch, ${k.tint} 16%, transparent)`, color: k.tint }}>
          <Icon className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-medium uppercase tracking-wide" style={{ color: k.tint }}>
            {k.label}
          </div>
          <div className="truncate text-xs font-medium">{step.title}</div>
          <div className="truncate text-[11px] text-muted-foreground">{step.detail}</div>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <motion.button
            type="button"
            aria-label={`Test ${step.title}`}
            onClick={run}
            className="flex size-10 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 "
            initial={false}
            animate={{ opacity: hot || test !== "idle" ? 1 : 0, scale: hot || test !== "idle" ? 1 : 0.7 }}
            transition={spring}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span key={test} initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }} transition={{ type: "spring", stiffness: 600, damping: 24 }}>
                {test === "running" ? (
                  <LoaderCircle className="size-3.5 motion-safe:animate-spin" />
                ) : test === "done" ? (
                  <Check className="size-3.5 text-success" strokeWidth={3} />
                ) : (
                  <Play className="size-3.5" />
                )}
              </motion.span>
            </AnimatePresence>
          </motion.button>
          {step.added && (
            <motion.button
              type="button"
              aria-label={`Remove ${step.title}`}
              onClick={onRemove}
              className="flex size-10 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-destructive focus-visible:ring-[3px] focus-visible:ring-ring/50"
              initial={false}
              animate={{ opacity: hot ? 1 : 0, scale: hot ? 1 : 0.7 }}
              transition={spring}
            >
              <X className="size-3.5" />
            </motion.button>
          )}
        </div>
      </div>
      <span className="sr-only" aria-live="polite">
        {test === "done" ? `${step.title} passed its test` : ""}
      </span>
    </motion.div>
  );
}

function Port({ hot, side }: { hot: boolean; side: "top" | "bottom" }) {
  return (
    <motion.span
      aria-hidden
      className={cn("absolute start-1/2 z-10 size-2.5 rounded-full border-2 border-card bg-muted-foreground ltr:-translate-x-1/2 rtl:translate-x-1/2", side === "top" ? "-top-[5px]" : "-bottom-[5px]")}
      initial={false}
      animate={{ scale: hot ? 1.35 : 0.8, backgroundColor: hot ? "var(--primary)" : "var(--muted-foreground)" }}
      transition={{ type: "spring", stiffness: 600, damping: 20 }}
    />
  );
}

function Edge({ onAdd, pulse, spring }: { onAdd: () => void; pulse: boolean; spring: Transition }) {
  const [hot, setHot] = useState(false);
  const reduce = useReducedMotion();
  return (
    <div className="relative flex h-8 items-center justify-center" onPointerEnter={() => setHot(true)} onPointerLeave={() => setHot(false)}>
      <span className="absolute inset-y-0 start-1/2 w-px bg-border ltr:-translate-x-1/2 rtl:translate-x-1/2" />
      {pulse && hot && !reduce && (
        <motion.span
          aria-hidden
          className="absolute start-1/2 top-0 h-3 w-0.5 rounded-full bg-primary ltr:-translate-x-1/2 rtl:translate-x-1/2"
          initial={{ y: -6, opacity: 0 }}
          animate={{ y: 26, opacity: [0, 1, 1, 0] }}
          transition={{ duration: 0.7, repeat: Infinity, ease: "easeIn" }}
        />
      )}
      <motion.button
        type="button"
        aria-label="Add a step here"
        onClick={onAdd}
        onFocus={() => setHot(true)}
        onBlur={() => setHot(false)}
        className="relative flex size-7 items-center justify-center rounded-full border bg-card text-muted-foreground shadow-card outline-none hover:text-primary focus-visible:ring-[3px] focus-visible:ring-ring/50 before:absolute before:-inset-1.5 before:content-['']"
        initial={false}
        animate={{ opacity: hot ? 1 : 0, scale: hot ? 1 : 0.5, rotate: hot ? 0 : -90 }}
        transition={spring}
      >
        <Plus className="size-3.5" />
      </motion.button>
    </div>
  );
}

const NEW_STEPS: Omit<ActionStep, "id">[] = [
  { kind: "action", title: "Notify #sales in chat", detail: "Message with order link", icon: Bell, added: true },
  { kind: "condition", title: "Customer is new", detail: "First order on record", icon: Split, added: true },
  { kind: "action", title: "Send a follow-up", detail: "Wait 3 days, then email", icon: Mail, added: true },
];

export function ActionNode({ steps: initial = DEFAULT_STEPS, corner = 12, lift = 3, bounce = 40, pulse = true, className }: ActionNodeProps) {
  const [steps, setSteps] = useState(initial);
  const made = useRef(0);
  const spring: Transition = { type: "spring", stiffness: 420, damping: 32 - bounce * 0.2 };

  const add = (at: number) => {
    const tpl = NEW_STEPS[made.current % NEW_STEPS.length];
    made.current += 1;
    setSteps((s) => [...s.slice(0, at), { ...tpl, id: `n${made.current}` }, ...s.slice(at)]);
  };

  return (
    <div className={cn("flex w-full max-w-xs flex-col", className)}>
      <AnimatePresence initial={false}>
        {steps.map((s, i) => (
          <motion.div
            key={s.id}
            layout
            initial={{ opacity: 0, scale: 0.9, height: 0 }}
            animate={{ opacity: 1, scale: 1, height: "auto" }}
            exit={{ opacity: 0, scale: 0.9, height: 0 }}
            transition={spring}
          >
            <StepCard step={s} corner={corner} lift={lift} spring={spring} onRemove={() => setSteps((all) => all.filter((x) => x.id !== s.id))} />
            {i < steps.length - 1 && <Edge onAdd={() => add(i + 1)} pulse={pulse} spring={spring} />}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
